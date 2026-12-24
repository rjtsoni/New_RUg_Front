import React from 'react';

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Storefront render error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main role="alert" style={{ minHeight: '100vh', display: 'grid', placeContent: 'center', gap: 16, padding: 24, textAlign: 'center', color: '#354335', background: '#f7f5ef', fontFamily: 'sans-serif' }}>
        <h1 style={{ margin: 0 }}>This page had a problem.</h1>
        <p style={{ margin: 0 }}>Your shopping bag is saved. Reload the page to try again.</p>
        <button type="button" onClick={() => window.location.reload()} style={{ justifySelf: 'center', padding: '12px 20px', border: 0, color: '#fff', background: '#354335', cursor: 'pointer' }}>
          Reload page
        </button>
      </main>
    );
  }
}
