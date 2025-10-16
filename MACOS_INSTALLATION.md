# macOS Installation Guide for Activity Browser

## Quick Installation

1. Download the `.dmg` file from the [Releases page](../../releases)
2. Open the DMG file
3. Drag **Activity Browser** to the Applications folder
4. Follow the security workaround below (first time only)

## Security Warning: "App is Damaged"

When you first try to open Activity Browser, macOS will show this error:

> **"Activity Browser" ist beschädigt und kann nicht geöffnet werden.**
> **"Activity Browser" is damaged and can't be opened.**

### Why This Happens

This is **not** because the app is actually damaged or contains malware. It's macOS's security system (Gatekeeper) blocking apps that aren't signed with an Apple Developer certificate.

**The app is safe to use** - it's built from open source code using GitLab CI/CD.

### Solution (Choose One)

#### Method 1: Remove Quarantine Flag (Recommended)

Open **Terminal** and run:

```bash
xattr -cr /Applications/Activity\ Browser.app
```

Or if the app is still in Downloads:

```bash
xattr -cr ~/Downloads/Activity\ Browser.app
```

**What this does:** Removes the quarantine attribute macOS adds to downloaded files.

#### Method 2: Right-Click to Open

1. Right-click (or Control+Click) on **Activity Browser**
2. Select **"Open"** from the context menu
3. Click **"Open"** in the security dialog that appears
4. macOS will remember this choice

**Note:** If this method doesn't work, use Method 1 instead.

#### Method 3: System Settings

1. Try to open Activity Browser normally (it will be blocked)
2. Go to **System Settings → Privacy & Security**
3. Scroll down to the "Security" section
4. Click **"Open Anyway"** next to the Activity Browser message
5. Confirm by clicking **"Open"**

## Future Releases

In future versions, Activity Browser will be properly signed and notarized by Apple, eliminating the need for these workarounds.

## Troubleshooting

### "Operation not permitted" error

If you get a permission error when running the Terminal command, try:

```bash
sudo xattr -cr /Applications/Activity\ Browser.app
```

You'll need to enter your macOS password.

### App still won't open

1. Make sure you've moved the app to `/Applications/`
2. Try restarting your Mac
3. Check the Console app (Applications → Utilities → Console) for error messages
4. [Open an issue](../../issues) with the error details

## System Requirements

- macOS 11.0 (Big Sur) or later
- Apple Silicon (M1/M2/M3) or Intel processor
- 4 GB RAM minimum, 8 GB recommended

## Uninstallation

To remove Activity Browser:

1. Quit the app if it's running
2. Move `/Applications/Activity Browser.app` to Trash
3. Empty Trash

User data is stored in:
```
~/Library/Application Support/Brightway3/
```

Delete this folder if you want to remove all data as well.

## Need Help?

- [Report bugs or issues](../../issues)
- [View documentation](../../wiki)
- [Check the main README](../../blob/main/README.md)
