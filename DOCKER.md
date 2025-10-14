# Docker Deployment Guide

This guide explains how to run the Web Activity Browser using Docker and Docker Compose.

## Prerequisites

- **Docker**: Version 20.10 or later
- **Docker Compose**: Version 2.0 or later (included with Docker Desktop)

### Installing Docker

- **macOS/Windows**: Install [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- **Linux**: Install [Docker Engine](https://docs.docker.com/engine/install/) and [Docker Compose](https://docs.docker.com/compose/install/)

Verify installation:
```bash
docker --version
docker-compose --version
```

## Quick Start

### Development Mode

Run the application with hot-reload enabled:

```bash
# Build and start all services
docker-compose up --build

# Or run in detached mode (background)
docker-compose up -d --build
```

The application will be available at:
- **Frontend**: http://localhost:5174
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/docs

### Production Mode

For production deployment:

```bash
# Build and start with production configuration
docker-compose -f docker-compose.prod.yml up -d --build
```

The application will be available at:
- **Frontend**: http://localhost
- **Backend API**: http://localhost:8000

## Architecture

### Services

The Docker Compose setup includes two main services:

1. **backend** - FastAPI application
   - Port: 8000
   - Hot reload enabled in development
   - Gunicorn + Uvicorn workers in production
   - Persistent Brightway data volume

2. **frontend** - React + Vite application
   - Development: Port 5174 with Vite dev server
   - Production: Port 80 with Nginx
   - Hot module reload in development

### Networks

Services communicate via a bridge network called `app-network`.

### Volumes

- **brightway-data**: Persists Brightway LCA database data
  - Location in container: `/root/.local/share/Brightway3`
  - Survives container restarts and rebuilds

## Common Commands

### Starting Services

```bash
# Start in foreground (see logs)
docker-compose up

# Start in background
docker-compose up -d

# Start specific service
docker-compose up backend
```

### Stopping Services

```bash
# Stop all services
docker-compose down

# Stop and remove volumes (WARNING: deletes data!)
docker-compose down -v

# Stop specific service
docker-compose stop backend
```

### Viewing Logs

```bash
# All services
docker-compose logs

# Follow logs in real-time
docker-compose logs -f

# Specific service
docker-compose logs backend
docker-compose logs frontend

# Last 100 lines
docker-compose logs --tail=100
```

### Rebuilding

```bash
# Rebuild all services
docker-compose build

# Rebuild without cache
docker-compose build --no-cache

# Rebuild specific service
docker-compose build backend
```

### Accessing Containers

```bash
# Open shell in backend container
docker-compose exec backend bash

# Open shell in frontend container
docker-compose exec frontend sh

# Run command in container
docker-compose exec backend python tests/fixtures/create_test_project.py
```

### Checking Status

```bash
# List running services
docker-compose ps

# View resource usage
docker stats
```

## Development Workflow

### 1. Initial Setup

```bash
# Clone the repository
git clone <repository-url>
cd web-activity-browser

# Start services
docker-compose up -d
```

### 2. Create Test Data

```bash
# Create test Brightway project
docker-compose exec backend python tests/fixtures/create_test_project.py
```

### 3. Make Changes

- Edit files in `backend/app/` or `frontend/src/`
- Changes are automatically detected and reloaded
- **Backend**: Uvicorn auto-reload
- **Frontend**: Vite HMR (Hot Module Replacement)

### 4. View Logs

```bash
# Watch logs for errors
docker-compose logs -f
```

### 5. Run Tests

```bash
# Backend tests
docker-compose exec backend pytest tests/ -v

# Frontend E2E tests (requires services running)
cd frontend
npx playwright install  # First time only
npm run test:e2e
```

## Production Deployment

### 1. Environment Variables

Create a `.env` file in the project root:

```bash
# Security
SECRET_KEY=your-secure-secret-key-here

# CORS (add your production domain)
BACKEND_CORS_ORIGINS=https://yourdomain.com,https://www.yourdomain.com

# Brightway
BRIGHTWAY2_DIR=/root/.local/share/Brightway3
```

Generate a secure secret key:
```bash
openssl rand -hex 32
```

### 2. Build Production Images

```bash
docker-compose -f docker-compose.prod.yml build
```

### 3. Start Services

```bash
docker-compose -f docker-compose.prod.yml up -d
```

### 4. Verify Deployment

```bash
# Check service health
docker-compose -f docker-compose.prod.yml ps

# Check logs
docker-compose -f docker-compose.prod.yml logs

# Test endpoints
curl http://localhost:8000/health
curl http://localhost/
```

### 5. Production Best Practices

- ✅ Use HTTPS (add reverse proxy like Traefik or Nginx)
- ✅ Set secure SECRET_KEY
- ✅ Configure CORS for your domain only
- ✅ Set up monitoring (Prometheus, Grafana)
- ✅ Configure log aggregation
- ✅ Set up automatic backups of brightway-data volume
- ✅ Use Docker Secrets for sensitive data
- ✅ Enable resource limits (already configured)

## Volume Management

### Backup Brightway Data

```bash
# Create backup
docker run --rm \
  -v web-activity-browser_brightway-data:/data \
  -v $(pwd):/backup \
  alpine tar czf /backup/brightway-data-backup.tar.gz -C /data .
```

### Restore Brightway Data

```bash
# Restore from backup
docker run --rm \
  -v web-activity-browser_brightway-data:/data \
  -v $(pwd):/backup \
  alpine tar xzf /backup/brightway-data-backup.tar.gz -C /data
```

### Access Brightway Data

```bash
# List files in volume
docker run --rm \
  -v web-activity-browser_brightway-data:/data \
  alpine ls -la /data
```

### Use Custom Brightway Directory

Edit `docker-compose.yml` and replace the volume mount:

```yaml
volumes:
  # Instead of:
  # - brightway-data:/root/.local/share/Brightway3

  # Use:
  - /path/to/your/brightway/data:/root/.local/share/Brightway3
```

## Troubleshooting

### Port Already in Use

```bash
# Find process using port 8000
lsof -ti:8000

# Kill process or change port in docker-compose.yml
ports:
  - "8001:8000"  # Map to different host port
```

### Container Won't Start

```bash
# View detailed logs
docker-compose logs backend
docker-compose logs frontend

# Check container status
docker-compose ps

# Inspect container
docker inspect web-activity-browser-backend
```

### Permission Denied Errors

```bash
# Backend can't write to Brightway directory
# Fix: Adjust volume permissions
docker-compose exec backend chmod -R 755 /root/.local/share/Brightway3
```

### Out of Disk Space

```bash
# Remove unused images and containers
docker system prune -a

# Remove unused volumes (WARNING: deletes data!)
docker volume prune
```

### Networking Issues

```bash
# Check if containers can communicate
docker-compose exec frontend ping backend
docker-compose exec backend ping frontend

# Inspect network
docker network inspect web-activity-browser_app-network
```

### Hot Reload Not Working

**Backend:**
- Ensure volume mounts are correct in `docker-compose.yml`
- Check that `--reload` flag is in the command

**Frontend:**
- Ensure source files are mounted
- Check Vite config allows host `0.0.0.0`
- On Windows, hot reload may be slow due to filesystem

### Database Connection Issues

```bash
# Verify Brightway directory exists in container
docker-compose exec backend ls -la /root/.local/share/Brightway3

# Create if missing
docker-compose exec backend mkdir -p /root/.local/share/Brightway3
```

## Performance Optimization

### Resource Limits

Adjust in `docker-compose.yml`:

```yaml
deploy:
  resources:
    limits:
      cpus: '2'
      memory: 2G
    reservations:
      cpus: '0.5'
      memory: 512M
```

### Build Cache

```bash
# Use BuildKit for faster builds
export DOCKER_BUILDKIT=1
export COMPOSE_DOCKER_CLI_BUILD=1
docker-compose build
```

### Multi-stage Builds

The Dockerfiles already use multi-stage builds:
- Frontend: `builder` → `production`
- Backend: Optimized layer caching

## Security Considerations

### Development

- ✅ CORS allows localhost
- ✅ Debug mode enabled
- ✅ Source code mounted

### Production

- ✅ Change default SECRET_KEY
- ✅ Restrict CORS to specific domains
- ✅ Use HTTPS only
- ✅ Run as non-root user (TODO)
- ✅ Scan images for vulnerabilities:
  ```bash
  docker scan web-activity-browser-backend
  docker scan web-activity-browser-frontend
  ```

## Monitoring

### Health Checks

Both services have health checks configured:

```bash
# Check health status
docker-compose ps

# View health check logs
docker inspect web-activity-browser-backend | grep Health -A 10
```

### Resource Usage

```bash
# Real-time stats
docker stats

# One-time stats
docker stats --no-stream
```

### Logs

```bash
# Export logs
docker-compose logs > application.log

# Send logs to external service (e.g., Elasticsearch)
# Configure in docker-compose.yml:
logging:
  driver: "json-file"
  options:
    max-size: "10m"
    max-file: "3"
```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Docker Build
on: [push]
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Build images
        run: docker-compose build
      - name: Run tests
        run: |
          docker-compose up -d
          docker-compose exec -T backend pytest tests/
```

### GitLab CI Example

```yaml
docker-build:
  image: docker:latest
  services:
    - docker:dind
  script:
    - docker-compose build
    - docker-compose up -d
    - docker-compose exec -T backend pytest tests/
```

## Updating

### Update Images

```bash
# Pull latest base images
docker-compose pull

# Rebuild services
docker-compose build

# Restart with new images
docker-compose up -d
```

### Update Dependencies

**Backend:**
```bash
# Update requirements.txt, then:
docker-compose build backend
docker-compose up -d backend
```

**Frontend:**
```bash
# Update package.json, then:
docker-compose build frontend
docker-compose up -d frontend
```

## Cleanup

### Remove Everything

```bash
# Stop and remove containers, networks
docker-compose down

# Also remove volumes (WARNING: deletes data!)
docker-compose down -v

# Remove images
docker-compose down --rmi all
```

### Start Fresh

```bash
# Complete reset
docker-compose down -v --rmi all
docker system prune -af --volumes
docker-compose up -d --build
```

## Getting Help

- **Docker Docs**: https://docs.docker.com/
- **Docker Compose Docs**: https://docs.docker.com/compose/
- **Project Issues**: Check project README and QUICKSTART.md
- **Logs**: Always check `docker-compose logs` first

## Next Steps

After getting Docker setup working:

1. Configure for your production environment
2. Set up HTTPS with a reverse proxy
3. Configure automated backups
4. Set up monitoring and alerting
5. Implement CI/CD pipeline

---

**Happy Dockerizing! 🐳**
