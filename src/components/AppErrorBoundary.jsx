import { Component } from 'react';
export default class AppErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <main className="mx-auto max-w-lg p-8 text-center"><h1 className="text-2xl">Ứng dụng gặp sự cố</h1><p className="my-4">Bản nháp đã lưu trên máy vẫn được giữ. Tải lại để tiếp tục.</p><button className="rounded-lg bg-primary px-4 py-2 text-primary-foreground" onClick={() => window.location.reload()}>Tải lại ứng dụng</button></main>;
    return this.props.children;
  }
}
