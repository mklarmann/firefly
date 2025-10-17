# Docker Registry Usage

This document explains how to use the Docker images built and pushed to GitLab Container Registry by CI/CD.

## GitLab CI/CD Docker Builds

The GitLab CI pipeline automatically builds and pushes Docker images on these branches:
- `main` - Production images
- `develop` - Development images
- Git tags - Tagged releases

### Image Naming Convention

Images are pushed to the GitLab Container Registry with multiple tags:

**Backend:**
```
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/backend:main
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/backend:develop
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/backend:abc1234      # commit SHA
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/backend:latest       # latest build
```

**Frontend:**
```
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/frontend:main
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/frontend:develop
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/frontend:abc1234     # commit SHA
registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/frontend:latest      # latest build
```

## Using Pre-built Images for Deployment

### Option 1: Pull Images from Registry

Instead of building locally, pull pre-built images:

```bash
# Login to GitLab Container Registry
docker login registry.gitlab.com
# Enter your GitLab username and personal access token

# Pull backend image
docker pull registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/backend:latest

# Pull frontend image
docker pull registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/frontend:latest
```

### Option 2: Use Docker Compose with Registry Images

Create a `docker-compose.registry.yml` file that uses registry images:

```yaml
version: '3.8'

services:
  backend:
    image: registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/backend:latest
    container_name: web-activity-browser-backend-prod
    expose:
      - "8000"
    volumes:
      - brightway-data:/root/.local/share/Brightway3
    environment:
      - PYTHONUNBUFFERED=1
      - BRIGHTWAY2_DIR=/root/.local/share/Brightway3
      - API_V1_STR=/api/v1
      - BACKEND_CORS_ORIGINS=${CORS_ORIGINS:-http://localhost}
      - SECRET_KEY=${SECRET_KEY:-CHANGE_THIS_IN_PRODUCTION}
    command: ["gunicorn", "app.main:app", "-w", "1", "-k", "uvicorn.workers.UvicornWorker", "-b", "0.0.0.0:8000"]
    networks:
      - app-network
    restart: always

  frontend:
    image: registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/frontend:latest
    container_name: web-activity-browser-frontend-prod
    expose:
      - "80"
    depends_on:
      - backend
    networks:
      - app-network
    restart: always

  nginx:
    image: nginx:alpine
    container_name: web-activity-browser-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/conf.d:/etc/nginx/conf.d:ro
      - ${SSL_CERT_PATH:-./nginx/ssl}:/etc/nginx/ssl:ro
      - nginx-logs:/var/log/nginx
    depends_on:
      - frontend
      - backend
    networks:
      - app-network
    restart: always

networks:
  app-network:
    driver: bridge

volumes:
  brightway-data:
    driver: local
  nginx-logs:
    driver: local
```

Then deploy with:

```bash
# Login to registry
docker login registry.gitlab.com

# Pull and start services
docker compose -f docker-compose.registry.yml pull
docker compose -f docker-compose.registry.yml up -d
```

### Option 3: Use Specific Versions

Pin to a specific commit SHA for reproducible deployments:

```bash
# In docker-compose.registry.yml
services:
  backend:
    image: registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/backend:abc1234
  frontend:
    image: registry.gitlab.com/YOUR_GROUP/YOUR_PROJECT/frontend:abc1234
```

## CI/CD Image Build Process

The GitLab CI pipeline (`.gitlab-ci.yml`) includes these Docker build stages:

1. **docker:backend** - Builds backend image using `backend/Dockerfile`
   - Uses `uv` for fast Python dependency installation
   - Includes Brightway2 LCA framework
   - Single worker Gunicorn configuration

2. **docker:frontend** - Builds frontend image using `frontend/Dockerfile`
   - Multi-stage build (builder + production)
   - Production stage uses Nginx Alpine
   - Minimal final image size

### Triggering Builds

Docker images are automatically built when you:
- Push to `main` or `develop` branches
- Create a git tag

To manually trigger a build:
1. Go to CI/CD → Pipelines
2. Click "Run Pipeline"
3. Select branch
4. Docker images will be built and pushed automatically

## Local Development vs Production

**Local Development** (`docker-compose.yml`):
- Builds images locally
- Mounts source code for hot-reload
- Development-friendly configuration

**Production** (`docker-compose.prod.yml`):
- Builds optimized production images
- No source code mounts
- Resource limits applied
- Single Gunicorn worker (critical for multiprocessing queues)

**Production with Registry** (`docker-compose.registry.yml`):
- Pulls pre-built images from GitLab
- Fastest deployment
- Consistent builds across environments
- No build tools needed on deployment server

## Deployment Server Requirements

When using registry images, the deployment server only needs:
- Docker and Docker Compose
- Network access to GitLab Container Registry
- GitLab authentication (personal access token)

No build tools (Python, Node.js, compilers) are required!

## Verifying Images

Check available images in GitLab:
1. Go to your project in GitLab
2. Navigate to Packages & Registries → Container Registry
3. You'll see `backend` and `frontend` repositories
4. Click each to see available tags

## Cleanup Old Images

GitLab has retention policies for container images. Configure in:
- Settings → Packages & Registries → Cleanup policies

Recommended settings:
- Keep most recent: 10 tags
- Keep tags matching: `^(main|develop|v\\d+\\.\\d+\\.\\d+)$`
- Remove tags older than: 90 days

## Troubleshooting

### "unauthorized: authentication required"

Login to GitLab Container Registry:
```bash
docker login registry.gitlab.com
# Username: your-gitlab-username
# Password: personal-access-token (not your GitLab password!)
```

Create a personal access token with `read_registry` scope at:
https://gitlab.com/-/user_settings/personal_access_tokens

### Image not found

Check if the image was built:
1. Go to CI/CD → Pipelines
2. Click on the latest pipeline
3. Check `docker:backend` and `docker:frontend` jobs
4. Verify they completed successfully

### Pull is slow

GitLab Container Registry is fast, but large images take time. The backend image is ~500MB due to Brightway dependencies. Use GitLab's regional mirrors if available.

## Security Best Practices

1. **Use specific tags** in production, not `latest`
2. **Rotate tokens** regularly (personal access tokens)
3. **Scan images** for vulnerabilities (GitLab Ultimate feature)
4. **Use deploy tokens** for production servers (read-only access)

### Creating a Deploy Token

For production deployments, use deploy tokens instead of personal tokens:

1. Go to Settings → Repository → Deploy Tokens
2. Name: `production-server`
3. Scopes: `read_registry`
4. Click "Create deploy token"
5. Save the username and token

Then on the server:
```bash
docker login registry.gitlab.com -u <deploy-token-username> -p <deploy-token>
```

## Benefits of Using Registry Images

✅ **Faster deployments** - No build time on deployment server
✅ **Consistent builds** - Same image across all environments
✅ **Version control** - Tag-based versioning
✅ **Rollback capability** - Keep previous versions
✅ **Minimal server requirements** - No build tools needed
✅ **CI/CD integration** - Automated builds on every commit

## Next Steps

1. Configure your `docker-compose.registry.yml` with your GitLab project path
2. Login to GitLab Container Registry on your deployment server
3. Pull and deploy images
4. Set up automated deployments with GitLab CI/CD

For more information, see:
- `DEPLOYMENT.md` - General deployment guide
- `.gitlab-ci.yml` - CI/CD configuration
- `docker-compose.prod.yml` - Production Docker Compose configuration
