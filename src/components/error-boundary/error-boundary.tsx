import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ui } from '../ui';
import styles from './error-boundary.module.css';

const CrashedPage = ({ error }: { error: Error }) => {
  const { t } = useTranslation();
  return (
    <div className={styles.page} role='alert'>
      <h1>{t('page_crashed')}</h1>
      <p>{error.message}</p>
      <button type='button' className={ui.primary} onClick={() => window.location.reload()}>
        {t('reload')}
      </button>
    </div>
  );
};

interface ErrorBoundaryProps {
  /** The address on screen. Going to another one is enough to leave a page that crashed. */
  pathname: string;
  children: ReactNode;
}

interface ErrorBoundaryState {
  pathname: string;
  error?: Error;
}

/** Keeps the header and navigation when a page throws while rendering, instead of leaving a blank window. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { pathname: this.props.pathname };

  static getDerivedStateFromProps({ pathname }: ErrorBoundaryProps, state: ErrorBoundaryState) {
    return pathname === state.pathname ? null : { pathname, error: undefined };
  }

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('A page crashed', error, info.componentStack);
  }

  override render() {
    return this.state.error ? <CrashedPage error={this.state.error} /> : this.props.children;
  }
}
