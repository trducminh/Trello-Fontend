import Link from 'next/link';

export default function NotFound() {
  return (
    <main style={{ padding: 48, textAlign: 'center' }}>
      <h1>Không tìm thấy trang</h1>
      <p className="muted">Trang bạn tìm không tồn tại hoặc đã bị xóa.</p>
      <Link href="/dashboard" className="btn btn-primary">
        Về trang chủ
      </Link>
    </main>
  );
}
