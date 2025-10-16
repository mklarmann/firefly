# Activity Browser for macOS

## Installation

1. **Drag "Activity Browser" to the Applications folder**
2. **Open the app** from Applications

## ⚠️ Important: First Launch Security Notice

When you first open Activity Browser, macOS may show a security warning:

> **"Activity Browser is damaged and can't be opened"**

**This is normal!** The app is not actually damaged. macOS shows this for apps that aren't signed with an Apple Developer certificate.

### Quick Fix

Open **Terminal** (Applications → Utilities → Terminal) and paste this command:

```bash
xattr -cr /Applications/Activity\ Browser.app
```

Press Enter, then try opening Activity Browser again.

### Alternative: Right-Click Method

1. **Right-click** on Activity Browser in Applications
2. Select **"Open"**
3. Click **"Open"** in the security dialog

---

## Why This Happens

Activity Browser is built from open-source code using automated CI/CD pipelines. It's completely safe to use, but currently isn't signed with an Apple Developer certificate (which requires a $99/year Apple Developer account).

Future releases will be properly signed and notarized to avoid this security warning.

---

## Need More Help?

📖 **Full Installation Guide:** See `MACOS_INSTALLATION.md` in the project repository

🐛 **Report Issues:** https://gitlab.com/eaternity/brightcon/web-activity-browser/-/issues

📚 **Documentation:** https://gitlab.com/eaternity/brightcon/web-activity-browser

---

## About Activity Browser

Activity Browser is a modern web-based interface for Brightway2 Life Cycle Assessment framework, providing a user-friendly way to manage LCA projects, databases, and activities.

**System Requirements:**
- macOS 11.0 (Big Sur) or later
- 4 GB RAM minimum (8 GB recommended)

**Built with:** Tauri 2.0, React 19, TypeScript, Brightway2 2.4.7
