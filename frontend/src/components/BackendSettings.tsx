/**
 * Backend Settings Dialog
 *
 * Allows users to configure the backend server:
 * - Bundled Backend: Use the Python backend bundled with the app
 * - Localhost Server: Connect to manually started backend on localhost:8000
 * - Remote Server: Connect to a remote Brightway server
 */

import { useState, useEffect } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface BackendConfig {
  mode: 'bundled' | 'localhost' | 'remote'
  remote_url: string
  local_port: number
}

export function BackendSettings() {
  const [open, setOpen] = useState(false)
  const [config, setConfig] = useState<BackendConfig | null>(null)
  const [remoteUrl, setRemoteUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Render check - this should appear immediately when component mounts
  console.log('[BackendSettings] Component rendered, open:', open)

  // Load config on mount so dialog is ready
  useEffect(() => {
    const loadInitialConfig = async () => {
      // Check if we're running in Tauri
      if (typeof window !== 'undefined' && '__TAURI__' in window) {
        try {
          const currentConfig = await invoke<BackendConfig>('get_backend_config')
          console.log('[BackendSettings] Initial config loaded:', currentConfig)
          setConfig(currentConfig)
          setRemoteUrl(currentConfig.remote_url || '')
        } catch (err) {
          console.error('[BackendSettings] Failed to load initial config:', err)
          // Set a default config so dialog can render
          setConfig({
            mode: 'bundled',
            remote_url: '',
            local_port: 8000,
          })
        }
      } else {
        // In browser mode, use default config
        console.log('[BackendSettings] Running in browser mode, using default config')
        setConfig({
          mode: 'bundled',
          remote_url: '',
          local_port: 8000,
        })
      }
    }

    loadInitialConfig()
  }, [])

  // Listen for settings dialog open event from native menu
  // Only available in Tauri desktop app, not in browser
  useEffect(() => {
    console.log('[BackendSettings] Setting up event listener for open-backend-settings')

    // Check if we're running in Tauri
    if (typeof window !== 'undefined' && '__TAURI__' in window) {
      const unlisten = listen('open-backend-settings', async () => {
        console.log('[BackendSettings] Received open-backend-settings event!')
        try {
          // Reload config when dialog opens to ensure it's current
          const currentConfig = await invoke<BackendConfig>('get_backend_config')
          console.log('[BackendSettings] Reloaded config:', currentConfig)
          setConfig(currentConfig)
          setRemoteUrl(currentConfig.remote_url || '')
          setError(null)
          setOpen(true)
          console.log('[BackendSettings] Dialog opened')
        } catch (err) {
          console.error('[BackendSettings] Failed to reload backend config:', err)
          // Use existing config or default, show error
          setError(`Failed to load backend configuration: ${err}`)
          setOpen(true)
          console.log('[BackendSettings] Dialog opened with existing/default config due to error')
        }
      })

      return () => {
        console.log('[BackendSettings] Cleaning up event listener')
        unlisten.then(fn => fn())
      }
    }
  }, [])

  const handleSaveRemoteUrl = async () => {
    if (!remoteUrl.trim()) {
      setError('Please enter a valid URL')
      return
    }

    // Basic URL validation
    try {
      new URL(remoteUrl)
    } catch {
      setError('Please enter a valid URL (e.g., https://brightway.company.com)')
      return
    }

    setLoading(true)
    setError(null)

    try {
      await invoke('set_remote_backend', { url: remoteUrl })
      setOpen(false)
      // App will restart automatically
    } catch (err) {
      console.error('Failed to set remote backend:', err)
      setError(`Failed to configure remote backend: ${err}`)
    } finally {
      setLoading(false)
    }
  }

  const handleSetBundled = async () => {
    setLoading(true)
    setError(null)

    try {
      const newConfig: BackendConfig = {
        mode: 'bundled',
        remote_url: '',
        local_port: 8000,
      }
      await invoke('set_backend_config', { config: newConfig })
      setOpen(false)
      // App will restart automatically
    } catch (err) {
      console.error('Failed to set bundled backend:', err)
      setError(`Failed to configure bundled backend: ${err}`)
    } finally {
      setLoading(false)
    }
  }

  const handleSetLocalhost = async () => {
    setLoading(true)
    setError(null)

    try {
      const newConfig: BackendConfig = {
        mode: 'localhost',
        remote_url: '',
        local_port: 8000,
      }
      await invoke('set_backend_config', { config: newConfig })
      setOpen(false)
      // App will restart automatically
    } catch (err) {
      console.error('Failed to set localhost backend:', err)
      setError(`Failed to configure localhost backend: ${err}`)
    } finally {
      setLoading(false)
    }
  }

  if (!config) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-[500px]" data-testid="backend-settings-dialog">
        <DialogHeader>
          <DialogTitle>Backend Configuration</DialogTitle>
          <DialogDescription>
            Choose how to connect to the Brightway backend server.
            The application will restart after changing the configuration.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Current Mode Display */}
          <div className="rounded-lg border p-3 bg-muted/50">
            <div className="text-sm font-medium mb-1">Current Mode</div>
            <div className="text-sm text-muted-foreground">
              {config.mode === 'bundled' && 'Bundled Backend (included with app)'}
              {config.mode === 'localhost' && 'Localhost Server (port 8000)'}
              {config.mode === 'remote' && `Remote Server: ${config.remote_url}`}
            </div>
          </div>

          {/* Mode Selection Buttons */}
          <div className="space-y-3">
            <div>
              <Label className="text-base font-semibold">Select Backend Mode</Label>
            </div>

            <Button
              variant={config.mode === 'bundled' ? 'default' : 'outline'}
              className="w-full justify-start h-auto py-3"
              onClick={handleSetBundled}
              disabled={loading}
              data-testid="bundled-backend-button"
            >
              <div className="text-left">
                <div className="font-semibold">Bundled Backend</div>
                <div className="text-xs opacity-80 font-normal">
                  Use the Python backend bundled with the application
                </div>
              </div>
            </Button>

            <Button
              variant={config.mode === 'localhost' ? 'default' : 'outline'}
              className="w-full justify-start h-auto py-3"
              onClick={handleSetLocalhost}
              disabled={loading}
              data-testid="localhost-backend-button"
            >
              <div className="text-left">
                <div className="font-semibold">Localhost Server</div>
                <div className="text-xs opacity-80 font-normal">
                  Connect to manually started backend on localhost:8000
                </div>
              </div>
            </Button>

            {/* Remote Server Configuration */}
            <div className="space-y-2 rounded-lg border p-3">
              <Label htmlFor="remote-url" className="font-semibold">
                Remote Server
              </Label>
              <div className="text-xs text-muted-foreground mb-2">
                Connect to a remote Brightway server
              </div>
              <Input
                id="remote-url"
                type="url"
                placeholder="https://brightway.company.com"
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                disabled={loading}
                data-testid="remote-url-input"
              />
              <Button
                variant={config.mode === 'remote' ? 'default' : 'outline'}
                className="w-full"
                onClick={handleSaveRemoteUrl}
                disabled={loading || !remoteUrl.trim()}
                data-testid="save-remote-url-button"
              >
                {loading ? 'Saving...' : 'Set Remote Server'}
              </Button>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="rounded-lg border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={loading}
            data-testid="cancel-button"
          >
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
