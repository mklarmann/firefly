#!/bin/bash
# Deployment script for Brightway Firefly
# Usage: ./deploy.sh [command]

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
COMPOSE_FILE="docker-compose.prod.yml"
PROJECT_NAME="web-act-browser"

# Detect Docker Compose command (prefer plugin over standalone)
if docker compose version &> /dev/null; then
    COMPOSE_CMD="docker compose"  # Modern Docker Compose plugin
elif command -v docker-compose &> /dev/null; then
    COMPOSE_CMD="docker-compose"  # Legacy standalone binary
else
    echo -e "${RED}[ERROR]${NC} Docker Compose not found!"
    echo "Please install Docker Compose plugin or standalone binary"
    exit 1
fi

# Helper functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

check_docker() {
    if ! command -v docker &> /dev/null; then
        log_error "Docker is not installed. Please install Docker first."
        exit 1
    fi

    log_info "Docker version: $(docker --version)"
    log_info "Using: $COMPOSE_CMD"
    log_info "Compose version: $($COMPOSE_CMD version --short 2>/dev/null || $COMPOSE_CMD --version)"
}

check_env() {
    if [ ! -f ".env.production" ]; then
        log_error ".env.production not found!"
        log_info "Please create .env.production from .env.production.example"
        log_info "Run: cp .env.production.example .env.production"
        exit 1
    fi

    # Check for default values that should be changed
    if grep -q "CHANGE_THIS_IN_PRODUCTION" .env.production; then
        log_error "Please update SECRET_KEY in .env.production"
        log_info "Generate one with: openssl rand -hex 64"
        exit 1
    fi

    log_info "Environment file check passed"
}

check_ssl() {
    if [ ! -f "nginx/ssl/cert.pem" ] || [ ! -f "nginx/ssl/key.pem" ]; then
        log_warn "SSL certificates not found in nginx/ssl/"
        log_warn "Application will start but SSL will not work"
        log_info "See nginx/ssl/README.md for certificate setup instructions"
        read -p "Continue anyway? (y/N) " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    else
        log_info "SSL certificates found"
    fi
}

build() {
    log_info "Building Docker images..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" build "$@"
    log_info "Build complete"
}

deploy() {
    log_info "Starting deployment..."

    # Run checks
    check_docker
    check_env
    check_ssl

    # Build and start
    log_info "Building images..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" build

    log_info "Starting services..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" up -d

    log_info "Waiting for services to be healthy..."
    sleep 5

    # Check status
    $COMPOSE_CMD -f "$COMPOSE_FILE" ps

    log_info "Deployment complete!"
    log_info "Check logs with: ./deploy.sh logs"
}

update() {
    log_info "Updating deployment..."

    # Pull latest code if using git
    if [ -d ".git" ]; then
        log_info "Pulling latest code..."
        git pull
    fi

    # Rebuild and restart
    log_info "Rebuilding images..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" up -d --build

    log_info "Update complete!"
    log_info "Check logs with: ./deploy.sh logs"
}

stop() {
    log_info "Stopping services..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" down
    log_info "Services stopped"
}

restart() {
    log_info "Restarting services..."
    $COMPOSE_CMD -f "$COMPOSE_FILE" restart
    log_info "Services restarted"
}

logs() {
    $COMPOSE_CMD -f "$COMPOSE_FILE" logs -f "$@"
}

status() {
    log_info "Service status:"
    $COMPOSE_CMD -f "$COMPOSE_FILE" ps

    echo ""
    log_info "Resource usage:"
    docker stats --no-stream --format "table {{.Container}}\t{{.CPUPerc}}\t{{.MemUsage}}" \
        $($COMPOSE_CMD -f "$COMPOSE_FILE" ps -q)
}

health() {
    log_info "Checking application health..."

    # Check nginx
    if curl -sf http://localhost/health > /dev/null; then
        log_info "✓ Nginx is healthy"
    else
        log_error "✗ Nginx health check failed"
    fi

    # Check backend
    if curl -sf http://localhost/api/v1/health > /dev/null; then
        log_info "✓ Backend is healthy"
    else
        log_error "✗ Backend health check failed"
    fi
}

backup() {
    log_info "Creating backup..."

    BACKUP_DIR="backups"
    mkdir -p "$BACKUP_DIR"

    TIMESTAMP=$(date +%Y%m%d-%H%M%S)
    BACKUP_FILE="$BACKUP_DIR/brightway-data-$TIMESTAMP.tar.gz"

    docker run --rm \
        -v ${PROJECT_NAME}_brightway-data:/data \
        -v "$(pwd)/$BACKUP_DIR":/backup \
        alpine tar czf "/backup/brightway-data-$TIMESTAMP.tar.gz" /data

    log_info "Backup created: $BACKUP_FILE"
}

setup_env() {
    log_info "Setting up environment file..."

    if [ -f ".env.production" ]; then
        log_warn ".env.production already exists"
        read -p "Overwrite? (y/N) " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 0
        fi
    fi

    cp .env.production.example .env.production

    # Generate SECRET_KEY
    SECRET_KEY=$(openssl rand -hex 64)

    # Update .env.production
    if [[ "$OSTYPE" == "darwin"* ]]; then
        # macOS
        sed -i '' "s/CHANGE_THIS_IN_PRODUCTION_USE_OPENSSL_RAND_HEX_64/$SECRET_KEY/" .env.production
    else
        # Linux
        sed -i "s/CHANGE_THIS_IN_PRODUCTION_USE_OPENSSL_RAND_HEX_64/$SECRET_KEY/" .env.production
    fi

    log_info "Environment file created: .env.production"
    log_warn "Please update ADMIN_PASSWORD in .env.production"
    log_info "Run: nano .env.production"
}

show_help() {
    cat << EOF
Brightway Firefly Deployment Script

Usage: ./deploy.sh [command]

Note: This script uses Docker Compose plugin (docker compose) and automatically
      falls back to standalone docker-compose if the plugin is not available.

Commands:
    deploy      - Full deployment (build and start services)
    update      - Update deployment (pull code, rebuild, restart)
    build       - Build Docker images only
    start       - Start services
    stop        - Stop services
    restart     - Restart services
    logs        - Show and follow logs (optional: specify service)
    status      - Show service status and resource usage
    health      - Check application health
    backup      - Backup Brightway data
    setup-env   - Create .env.production from template
    help        - Show this help message

Examples:
    ./deploy.sh deploy              # Full deployment
    ./deploy.sh update              # Update existing deployment
    ./deploy.sh logs backend        # Show backend logs
    ./deploy.sh build frontend      # Rebuild only frontend
    ./deploy.sh backup              # Create data backup

Configuration:
    - Environment: .env.production
    - SSL Certificates: nginx/ssl/cert.pem, nginx/ssl/key.pem
    - Compose File: $COMPOSE_FILE

Documentation:
    - Full deployment guide: DEPLOYMENT.md
    - SSL setup: nginx/ssl/README.md
    - Architecture: CLAUDE.md

EOF
}

# Main script
case "${1:-help}" in
    deploy)
        deploy
        ;;
    update)
        update
        ;;
    build)
        shift
        build "$@"
        ;;
    start)
        $COMPOSE_CMD -f "$COMPOSE_FILE" up -d
        ;;
    stop)
        stop
        ;;
    restart)
        restart
        ;;
    logs)
        shift
        logs "$@"
        ;;
    status)
        status
        ;;
    health)
        health
        ;;
    backup)
        backup
        ;;
    setup-env)
        setup_env
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        log_error "Unknown command: $1"
        echo ""
        show_help
        exit 1
        ;;
esac
