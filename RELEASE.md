# Release Process

This document describes how to create and publish desktop application releases for Activity Browser.

## Overview

The GitLab CI pipeline can build native desktop installers for:
- **macOS**: `.dmg` (Universal Binary - Apple Silicon + Intel)
- **Windows**: `.msi` installer
- **Linux**: `.deb` (Debian/Ubuntu) and `.AppImage` (Universal)

## Prerequisites

### GitLab Runners

You need GitLab Runners with the following tags configured:
- `macos` - macOS runner with Xcode installed
- `windows` - Windows runner with Chocolatey installed
- Linux builds use Docker runners (no special tag needed)

### Required Tools on Runners

**macOS Runner:**
- Xcode Command Line Tools (`xcode-select --install`)
- Homebrew (optional, for additional dependencies)

**Windows Runner:**
- Chocolatey package manager
- PowerShell 5.1+

**Linux Runner:**
- Docker (GitLab uses ubuntu:22.04 image)

## Creating a Release

### 1. Prepare the Release

Before triggering the release pipeline:

1. **Update version in `frontend/package.json`:**
   ```json
   {
     "version": "0.2.0"
   }
   ```

2. **Update CHANGELOG.md** with release notes

3. **Commit and push changes:**
   ```bash
   git add frontend/package.json CHANGELOG.md
   git commit -m "Release v0.2.0"
   git push origin main
   ```

### 2. Trigger the Release Pipeline

1. Go to your GitLab project: **CI/CD > Pipelines**

2. Click **"Run Pipeline"** button (top right)

3. Select the branch you want to release from (usually `main`)

4. Click **"Run Pipeline"**

5. Wait for the setup/test/build stages to complete automatically

### 3. Build Platform-Specific Installers

After the automatic stages complete, you'll see **manual jobs** in the `release` stage:

- `release:backend` - Builds Python backend wheel
- `release:macos` - Builds macOS .dmg
- `release:windows` - Builds Windows .msi
- `release:linux` - Builds Linux .deb and .AppImage
- `release:publish` - Creates GitLab Release

**To run the builds:**

1. Click the **play button** (▶️) next to `release:backend` first
2. Wait for it to complete
3. Click the play buttons for the platform builds you want:
   - `release:macos`
   - `release:windows`
   - `release:linux`

Each build takes **15-30 minutes** depending on the runner.

You can run multiple platform builds in parallel!

### 4. Publish the Release

Once all platform builds complete successfully:

1. Click the play button on `release:publish`

2. This will create a **GitLab Release** with:
   - Git tag (e.g., `v0.2.0`)
   - Release notes with download links
   - Installation instructions

3. Navigate to **Deployments > Releases** to see your release

4. Download links will be available for all built installers

## Build Artifacts

Each platform job creates artifacts that are available for **7 days**:

### macOS
```
frontend/src-tauri/target/release/bundle/dmg/Activity-Browser-0.2.0-macos-universal.dmg
frontend/src-tauri/target/release/bundle/macos/Activity Browser.app/
```

### Windows
```
frontend/src-tauri/target/release/bundle/msi/Activity-Browser-0.2.0-windows-x64.msi
```

### Linux
```
frontend/src-tauri/target/release/bundle/deb/activity-browser_0.2.0_amd64.deb
frontend/src-tauri/target/release/bundle/appimage/Activity-Browser-0.2.0-x86_64.AppImage
```

## Testing Installers

### macOS Testing
```bash
# Download the .dmg
open Activity-Browser-0.2.0-macos-universal.dmg

# Or install via command line
hdiutil attach Activity-Browser-0.2.0-macos-universal.dmg
cp -R "/Volumes/Activity Browser/Activity Browser.app" /Applications/
hdiutil detach "/Volumes/Activity Browser"
```

### Windows Testing
```powershell
# Run the installer
msiexec /i Activity-Browser-0.2.0-windows-x64.msi

# Or double-click the .msi file
```

### Linux Testing (Debian/Ubuntu)
```bash
# Install .deb
sudo dpkg -i activity-browser_0.2.0_amd64.deb

# Or test AppImage without installing
chmod +x Activity-Browser-0.2.0-x86_64.AppImage
./Activity-Browser-0.2.0-x86_64.AppImage
```

## Troubleshooting

### macOS Build Fails

**Error: "No code signing identity found"**

Tauri 2.0 doesn't require code signing for development builds. If you see this error:
1. Make sure your macOS runner has Xcode installed
2. Check that `xcode-select -p` points to a valid Xcode installation

**Error: "DMG creation failed"**

This usually means the bundle step succeeded but packaging failed. Check:
- Disk space on runner
- macOS version compatibility

### Windows Build Fails

**Error: "Visual Studio Build Tools not found"**

The pipeline attempts to install VS Build Tools automatically. If it fails:
1. Manually install on the Windows runner
2. Or update the pipeline to use a Windows image with pre-installed build tools

**Error: "Node.js installation failed"**

The pipeline uses Chocolatey to install Node.js. If it fails:
1. Verify Chocolatey is installed on the runner
2. Check Node.js version compatibility

### Linux Build Fails

**Error: "webkit2gtk not found"**

This is the most common Linux build error. The pipeline installs it automatically, but if it fails:
```bash
# On the runner or in the Docker image
apt-get update
apt-get install -y libwebkit2gtk-4.0-dev
```

## Release Checklist

Use this checklist for each release:

- [ ] Update version in `frontend/package.json`
- [ ] Update `frontend/src-tauri/tauri.conf.json` version (should match)
- [ ] Update `CHANGELOG.md` with release notes
- [ ] Commit version bump
- [ ] Push to main branch
- [ ] Run GitLab pipeline
- [ ] Trigger `release:backend` job
- [ ] Trigger platform-specific build jobs
- [ ] Verify build artifacts download correctly
- [ ] Test installers on each platform
- [ ] Trigger `release:publish` job
- [ ] Verify GitLab Release page looks correct
- [ ] Announce release to users

## Advanced: Building Locally

You can also build installers locally for testing:

### Local macOS Build
```bash
cd frontend
npm ci
npm run tauri build
```

### Local Windows Build
```powershell
cd frontend
npm ci
npm run tauri build
```

### Local Linux Build
```bash
cd frontend
npm ci
npm run tauri build
```

Built artifacts will be in:
```
frontend/src-tauri/target/release/bundle/
```

## Additional Resources

- [Tauri Build Guide](https://tauri.app/v1/guides/building/)
- [GitLab Release API](https://docs.gitlab.com/ee/api/releases/)
- [Code Signing for macOS](https://tauri.app/v1/guides/distribution/sign-macos)
- [Code Signing for Windows](https://tauri.app/v1/guides/distribution/sign-windows)
