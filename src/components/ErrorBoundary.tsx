import { Component, type ErrorInfo, type ReactNode } from 'react';
import { downloadFile, isoDate } from '../data';
import { clearAppStorage, serializeRawStorage } from '../storage';

type Props = { children: ReactNode };
type State = { error: Error | null };

const buttonStyle = {
  margin: '0.5rem',
  padding: '0.6rem 1.1rem',
  cursor: 'pointer',
  borderRadius: '8px',
  border: '1px solid #c9d1cc',
  background: '#ffffff',
  color: '#252b2a',
  font: 'inherit',
};

/**
 * Last line of defence. Besides reloading, it lets the user save the raw stored data
 * and, as a final resort, clear it, so a bad saved state can never lock them out.
 */
export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('Uncaught render error:', error, info);
  }
  private downloadBackup = () => {
    try {
      downloadFile(
        serializeRawStorage(),
        `folio-emergency-backup-${isoDate(new Date())}.json`,
        'application/json'
      );
    } catch {
      window.alert('The backup could not be created. Your data has not been changed.');
    }
  };
  private resetData = () => {
    const confirmed = window.confirm(
      'Delete all Folio data on this device and start fresh?\n\n' +
        'This cannot be undone. Download a backup first if you want to keep your data.'
    );
    if (!confirmed) return;
    try {
      clearAppStorage();
    } finally {
      window.location.reload();
    }
  };
  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          style={{
            maxWidth: '34rem',
            margin: '10vh auto',
            padding: '2rem',
            textAlign: 'center',
            fontFamily: 'Inter, system-ui, sans-serif',
            color: '#252b2a',
          }}
        >
          <h1 style={{ fontSize: '1.5rem' }}>Something went wrong</h1>
          <p style={{ color: '#4f5754', lineHeight: 1.6 }}>
            Try reloading first. If the problem keeps coming back, download a backup of your data,
            then reset the app. You can restore the backup later from Settings.
          </p>
          <div style={{ marginTop: '1.25rem' }}>
            <button style={buttonStyle} onClick={() => window.location.reload()}>
              Reload
            </button>
            <button style={buttonStyle} onClick={this.downloadBackup}>
              Download a backup
            </button>
            <button style={{ ...buttonStyle, color: '#a3473f' }} onClick={this.resetData}>
              Reset app data
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
