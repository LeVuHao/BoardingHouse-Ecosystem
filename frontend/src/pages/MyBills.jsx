import React, { useState, useEffect, useCallback } from 'react';
import { billingApi } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatMoney, numberToWordsVN } from '../utils/billingUtils';
import { escapeHtml } from '../utils/htmlEscape';
import toast from 'react-hot-toast';
import {
  Receipt,
  CheckCircle2,
  Clock,
  QrCode,
  Printer,
  Calendar,
  Home,
  Zap,
  Droplets,
  Trash2,
  Wifi,
  Sparkles,
  X,
  Copy,
  RefreshCw,
  AlertCircle,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Download,
  Upload,
  Send,
  MessageCircle,
  Mail,
  ExternalLink,
  ShieldCheck,
  Building2,
  CreditCard,
  User,
  FileText,
} from 'lucide-react';

const STATUS_META = {
  PAID: {
    label: 'ĐÃ THANH TOÁN',
    badgeBg: 'rgba(16, 185, 129, 0.14)',
    badgeColor: '#10b981',
    badgeBorder: 'rgba(16, 185, 129, 0.3)',
    topBar: 'linear-gradient(90deg, #10b981, #34d399)',
  },
  PENDING_CONFIRM: {
    label: 'CHỜ CHỦ TRỌ XÁC NHẬN',
    badgeBg: 'rgba(2, 132, 199, 0.15)',
    badgeColor: '#38bdf8',
    badgeBorder: 'rgba(56, 189, 248, 0.35)',
    topBar: 'linear-gradient(90deg, #0284c7, #38bdf8)',
  },
  OVERDUE: {
    label: 'QUÁ HẠN THANH TOÁN',
    badgeBg: 'rgba(239, 68, 68, 0.14)',
    badgeColor: '#f87171',
    badgeBorder: 'rgba(239, 68, 68, 0.35)',
    topBar: 'linear-gradient(90deg, #ef4444, #f97316)',
  },
  PARTIALLY_PAID: {
    label: 'THANH TOÁN MỘT PHẦN',
    badgeBg: 'rgba(245, 158, 11, 0.14)',
    badgeColor: '#fbbf24',
    badgeBorder: 'rgba(245, 158, 11, 0.35)',
    topBar: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
  },
  UNPAID: {
    label: 'CHỜ THANH TOÁN',
    badgeBg: 'rgba(245, 158, 11, 0.14)',
    badgeColor: '#fbbf24',
    badgeBorder: 'rgba(245, 158, 11, 0.35)',
    topBar: 'linear-gradient(90deg, #f59e0b, #ef4444)',
  },
};

function formatDateVN(value) {
  if (!value) return '---';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('vi-VN');
}

function formatDateTimeVN(value) {
  if (!value) return '---';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function normalizeFacebookUrl(raw) {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes('facebook.com') || trimmed.includes('fb.com') || trimmed.includes('m.me')) {
    return `https://${trimmed}`;
  }
  return `https://facebook.com/${trimmed.replace(/^@/, '')}`;
}

function normalizeZaloUrl(raw) {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/[^0-9]/g, '');
  return digits ? `https://zalo.me/${digits}` : '';
}

function compressImageToDataUrl(file, maxWidth = 1280, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => resolve(e.target.result);
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target.result);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function MyBills() {
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Payment QR Modal
  const [qrModalData, setQrModalData] = useState(null);
  const [loadingQrId, setLoadingQrId] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Tenant Confirmation Request State
  const [confirmNote, setConfirmNote] = useState('');
  const [confirmProofImage, setConfirmProofImage] = useState('');
  const [submittingConfirm, setSubmittingConfirm] = useState(false);

  // Fullscreen Image / QR Zoom Lightbox
  const [zoomImage, setZoomImage] = useState(null); // { src, title, isQr }
  const [zoomScale, setZoomScale] = useState(1);

  const loadBills = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await billingApi.getMyBills();
      const data = Array.isArray(res.data) ? res.data : [];
      data.sort((a, b) => (b.id || 0) - (a.id || 0));
      setBills(data);
      return data;
    } catch (err) {
      if (!silent) {
        toast.error(err.response?.data?.message || 'Không thể tải danh sách hóa đơn');
      }
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBills(false);
  }, [loadBills]);

  // Auto-poll payment status every 4s while Payment Modal is open and not PAID yet
  useEffect(() => {
    if (!qrModalData || qrModalData.status === 'PAID') return;

    const timer = setInterval(async () => {
      try {
        const res = await billingApi.getMyBills();
        const latest = Array.isArray(res.data) ? res.data : [];
        const current = latest.find((b) => b.id === qrModalData.billId);
        if (current) {
          if (current.status === 'PAID') {
            setQrModalData((prev) =>
              prev ? { ...prev, status: 'PAID', originalBill: current } : null
            );
            setBills(latest.sort((a, b) => (b.id || 0) - (a.id || 0)));
            toast.success(`🎉 Hóa đơn tháng ${current.monthYear} đã được thanh toán thành công!`);
          } else if (current.status !== qrModalData.status) {
            setQrModalData((prev) =>
              prev
                ? {
                    ...prev,
                    status: current.status,
                    originalBill: current,
                  }
                : null
            );
            setBills(latest.sort((a, b) => (b.id || 0) - (a.id || 0)));
          }
        }
      } catch {
        // Silent polling failure
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [qrModalData]);

  // Close zoom lightbox on Escape
  useEffect(() => {
    if (!zoomImage) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setZoomImage(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomImage]);

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(String(text));
    toast.success(`Đã sao chép ${label}: ${text}`);
  };

  const openZoomModal = (src, title, isQr = true) => {
    if (!src) return;
    setZoomScale(1);
    setZoomImage({ src, title, isQr });
  };

  const handleDownloadImage = async (src, filename = 'qr-thanh-toan.png') => {
    if (!src) return;
    try {
      if (src.startsWith('data:')) {
        const a = document.createElement('a');
        a.href = src;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success('Đã tải ảnh QR xuống thiết bị!');
        return;
      }
      const response = await fetch(src);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      toast.success('Đã tải ảnh QR xuống thiết bị!');
    } catch {
      window.open(src, '_blank', 'noopener,noreferrer');
      toast('Đã mở ảnh QR ở tab mới để lưu', { icon: '🖼️' });
    }
  };

  const handleOpenPayModal = async (bill) => {
    setLoadingQrId(bill.id);
    setConfirmNote(bill.tenantConfirmNote || '');
    setConfirmProofImage(bill.tenantProofImageUrl || '');
    try {
      const res = await billingApi.getBillPaymentQr(bill.id);
      const data = res.data || {};
      setQrModalData({
        billId: bill.id,
        monthYear: data.monthYear || bill.monthYear,
        amount: data.amount ?? bill.totalAmount,
        paymentCode: data.paymentCode || `BILL${bill.id}`,
        paymentMode: data.paymentMode || bill.paymentMode || (bill.qrImageUrl ? 'PERSONAL_QR' : 'SEPAY_AUTO'),
        qrImageUrl: data.qrImageUrl || bill.qrImageUrl || '',
        bankName: data.bankName || bill.bankName || '',
        bankAccount: data.bankAccount || bill.bankAccount || '',
        accountHolder: data.accountHolder || bill.bankOwner || '',
        landlordZalo: data.landlordZalo || bill.landlordZalo || '',
        landlordFacebook: data.landlordFacebook || bill.landlordFacebook || '',
        landlordEmail: data.landlordEmail || bill.landlordEmail || '',
        status: data.status || bill.status,
        originalBill: bill,
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Không thể tải thông tin thanh toán');
    } finally {
      setLoadingQrId(null);
    }
  };

  const handleCheckStatusNow = async () => {
    if (!qrModalData) return;
    setCheckingStatus(true);
    try {
      const latest = await loadBills(true);
      const current = latest?.find((b) => b.id === qrModalData.billId);
      if (!current) {
        toast.error('Không tìm thấy thông tin hóa đơn');
        return;
      }
      setQrModalData((prev) =>
        prev ? { ...prev, status: current.status, originalBill: current } : null
      );
      if (current.status === 'PAID') {
        toast.success('🎉 Tuyệt vời! Hóa đơn đã được thanh toán!');
      } else if (current.status === 'PENDING_CONFIRM') {
        toast('Hóa đơn đang chờ chủ trọ xác nhận', { icon: '🔔' });
      } else {
        toast('Chưa ghi nhận thanh toán mới. Vui lòng thử lại sau ít giây!', { icon: '⏳' });
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleProofFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP...)');
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setConfirmProofImage(dataUrl);
      toast.success('Đã đính kèm ảnh biên lai chuyển khoản!');
    } catch {
      toast.error('Không thể xử lý ảnh biên lai');
    }
  };

  const handleRequestConfirmation = async () => {
    if (!qrModalData) return;
    if (qrModalData.paymentMode === 'PERSONAL_QR' && !confirmNote.trim() && !confirmProofImage) {
      toast.error('Vui lòng đính kèm ảnh chụp chuyển khoản hoặc ghi chú thông tin giao dịch');
      return;
    }
    setSubmittingConfirm(true);
    try {
      const res = await billingApi.requestBillConfirmation(qrModalData.billId, {
        note: confirmNote.trim() || null,
        proofImageUrl: confirmProofImage || null,
      });
      const updated = res.data;
      setBills((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      setQrModalData((prev) =>
        prev
          ? {
              ...prev,
              status: updated.status || 'PENDING_CONFIRM',
              originalBill: updated,
            }
          : null
      );
      toast.success('Đã gửi yêu cầu xác nhận thanh toán tới chủ trọ!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gửi yêu cầu xác nhận thất bại');
    } finally {
      setSubmittingConfirm(false);
    }
  };

  // Print receipt ONLY for PAID bills
  const handlePrintInvoice = (bill) => {
    if (!bill || bill.status !== 'PAID') {
      toast.error('Chỉ có thể in biên lai sau khi hóa đơn đã được thanh toán!');
      return;
    }
    const win = window.open('', '_blank', 'width=850,height=950');
    if (!win) {
      toast.error('Trình duyệt đã chặn cửa sổ bật lên (Popup). Vui lòng cho phép mở Popup để in.');
      return;
    }
    const totalWords = numberToWordsVN(bill.totalAmount || 0);
    const items = [
      { label: 'Tiền phòng cố định', amount: bill.roomAmount },
      { label: 'Tiền điện tiêu thụ', amount: bill.electricityAmount },
      { label: 'Tiền nước sinh hoạt', amount: bill.waterAmount },
      { label: 'Phí dịch vụ rác / vệ sinh', amount: bill.garbageAmount },
      { label: 'Phí dịch vụ Wifi / Internet', amount: bill.wifiAmount },
      { label: bill.otherDescription || 'Phụ thu / Dịch vụ khác', amount: bill.otherAmount },
    ].filter((i) => Number(i.amount) > 0);

    win.document.write(`
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="UTF-8" />
        <title>Biên lai thanh toán #HDN-${bill.id}</title>
        <style>
          body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 36px; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 20px; }
          .brand { font-size: 22px; font-weight: 800; color: #1d4ed8; }
          .badge-paid { border: 2px solid #10b981; color: #047857; padding: 6px 14px; border-radius: 8px; font-weight: 800; font-size: 13px; text-transform: uppercase; }
          .title { text-align: center; font-size: 20px; font-weight: 800; margin: 16px 0 4px; text-transform: uppercase; }
          .sub { text-align: center; color: #475569; font-size: 13px; margin-bottom: 20px; }
          .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; background: #f8fafc; padding: 14px 18px; border-radius: 10px; border: 1px solid #cbd5e1; margin-bottom: 20px; font-size: 13.5px; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
          th, td { border: 1px solid #cbd5e1; padding: 10px 12px; font-size: 13.5px; }
          th { background: #eff6ff; text-align: left; }
          .right { text-align: right; }
          .total-row td { font-weight: 800; font-size: 15px; background: #ecfdf5; color: #065f46; }
          .words { font-style: italic; font-size: 13px; color: #334155; margin-bottom: 28px; }
          .sign-grid { display: grid; grid-template-columns: 1fr 1fr; text-align: center; margin-top: 36px; font-size: 13.5px; }
          @media print { body { margin: 16px; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">ROOMILY</div>
            <div style="font-size:12px;color:#475569;">Hệ thống Quản lý Phòng trọ &amp; Thanh toán Điện tử</div>
          </div>
          <div class="badge-paid">✓ ĐÃ THANH TOÁN</div>
        </div>
        <div class="title">BIÊN LAI THU TIỀN PHÒNG TRỌ</div>
        <div class="sub">Mã hóa đơn: #HDN-${escapeHtml(bill.id)} · Kỳ thanh toán: Tháng ${escapeHtml(bill.monthYear)}</div>
        <div class="meta-grid">
          <div><strong>Người thuê:</strong> ${escapeHtml(user?.fullName || user?.username || `Người thuê #${bill.tenantId}`)}</div>
          <div><strong>Phòng / Hợp đồng:</strong> Phòng #${escapeHtml(bill.roomId)} · HĐ #${escapeHtml(bill.contractId)}</div>
          <div><strong>Ngày phát hành:</strong> ${escapeHtml(formatDateVN(bill.issueDate))}</div>
          <div><strong>Hạn thanh toán:</strong> ${escapeHtml(formatDateVN(bill.dueDate))}</div>
          <div><strong>Kênh thanh toán:</strong> ${bill.paymentMode === 'SEPAY_AUTO' ? 'VietQR SePay Tự động' : 'Chuyển khoản QR Chủ trọ'}</div>
          <div><strong>Tài khoản thụ hưởng:</strong> ${bill.bankName ? `${escapeHtml(bill.bankName)} - ${escapeHtml(bill.bankAccount || '')}` : 'Theo QR chủ trọ'}</div>
        </div>
        <table>
          <thead>
            <tr>
              <th style="width:52px;">STT</th>
              <th>Khoản thu</th>
              <th class="right" style="width:180px;">Thành tiền (VNĐ)</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map(
                (item, idx) => `
              <tr>
                <td>${idx + 1}</td>
                <td>${escapeHtml(item.label)}</td>
                <td class="right">${escapeHtml(formatMoney(item.amount))}</td>
              </tr>`
              )
              .join('')}
            <tr class="total-row">
              <td colspan="2">TỔNG CỘNG ĐÃ THANH TOÁN</td>
              <td class="right">${escapeHtml(formatMoney(bill.totalAmount))}</td>
            </tr>
          </tbody>
        </table>
        <div class="words"><strong>Bằng chữ:</strong> ${escapeHtml(totalWords)}</div>
        ${bill.note ? `<div style="font-size:13px;color:#334155;"><strong>Ghi chú:</strong> ${escapeHtml(bill.note)}</div>` : ''}
        <div class="sign-grid">
          <div><strong>Người nộp tiền</strong><br/><span style="color:#64748b;font-size:12px;">(Đã thanh toán điện tử)</span></div>
          <div><strong>Đại diện Chủ trọ / Hệ thống</strong><br/><span style="color:#047857;font-size:12px;">Đã xác nhận thu đủ</span></div>
        </div>
        <script>window.onload = () => { window.print(); };</script>
      </body>
      </html>
    `);
    win.document.close();
  };

  // Summaries
  const unpaidBills = bills.filter(
    (b) => b.status === 'UNPAID' || b.status === 'OVERDUE' || b.status === 'PARTIALLY_PAID'
  );
  const pendingConfirmBills = bills.filter((b) => b.status === 'PENDING_CONFIRM');
  const paidBills = bills.filter((b) => b.status === 'PAID');

  const totalUnpaidAmount = [...unpaidBills, ...pendingConfirmBills].reduce(
    (sum, b) => sum + Number(b.totalAmount || 0),
    0
  );
  const totalPaidAmount = paidBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);

  const filteredBills = bills.filter((b) => {
    if (filterStatus === 'ALL') return true;
    if (filterStatus === 'UNPAID') {
      return b.status === 'UNPAID' || b.status === 'OVERDUE' || b.status === 'PARTIALLY_PAID';
    }
    return b.status === filterStatus;
  });

  return (
    <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '28px 20px 80px' }}>
      {/* Page Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          flexWrap: 'wrap',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #2563eb, #10b981)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                boxShadow: '0 6px 16px rgba(37, 99, 235, 0.25)',
              }}
            >
              <Receipt size={20} />
            </div>
            <h1 style={{ margin: 0, fontSize: '26px', fontWeight: 900, color: 'var(--text-primary)' }}>
              Hóa đơn của tôi
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
            Theo dõi tiền phòng, điện nước, quét mã QR sắc nét, liên hệ chủ trọ và gửi xác nhận thanh toán.
          </p>
        </div>

        <button
          onClick={() => loadBills(false)}
          disabled={loading}
          className="btn btn-outline"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 14px', fontWeight: 700 }}
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> Làm mới
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '24px',
        }}
      >
        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            padding: '18px 20px',
          }}
        >
          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '6px' }}>
            CẦN THANH TOÁN / CHỜ DUYỆT
          </div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#f59e0b' }}>
            {formatMoney(totalUnpaidAmount)}
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {unpaidBills.length} chờ nộp · {pendingConfirmBills.length} chờ chủ trọ duyệt
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            padding: '18px 20px',
          }}
        >
          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '6px' }}>
            ĐÃ THANH TOÁN
          </div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: '#10b981' }}>
            {formatMoney(totalPaidAmount)}
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {paidBills.length} hóa đơn đã hoàn tất (có thể in biên lai)
          </div>
        </div>

        <div
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '16px',
            padding: '18px 20px',
          }}
        >
          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '6px' }}>
            TỔNG SỐ HÓA ĐƠN
          </div>
          <div style={{ fontSize: '24px', fontWeight: 900, color: 'var(--text-primary)' }}>
            {bills.length}
          </div>
          <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Tài khoản: {user?.fullName || user?.username || 'Cư dân'}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '22px' }}>
        {[
          { key: 'ALL', label: `Tất cả (${bills.length})`, activeColor: '#2563eb' },
          { key: 'UNPAID', label: `Chưa thanh toán (${unpaidBills.length})`, activeColor: '#10b981' },
          { key: 'PENDING_CONFIRM', label: `Chờ xác nhận (${pendingConfirmBills.length})`, activeColor: '#0284c7' },
          { key: 'PAID', label: `Đã thanh toán (${paidBills.length})`, activeColor: '#059669' },
        ].map((tab) => {
          const active = filterStatus === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setFilterStatus(tab.key)}
              style={{
                padding: '9px 16px',
                borderRadius: '10px',
                border: active ? `1.5px solid ${tab.activeColor}` : '1px solid var(--border-color)',
                background: active ? tab.activeColor : 'var(--bg-card)',
                color: active ? '#ffffff' : 'var(--text-primary)',
                fontWeight: 800,
                fontSize: '13.5px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <div
          style={{
            padding: '56px 20px',
            textAlign: 'center',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '18px',
            color: 'var(--text-secondary)',
          }}
        >
          Đang tải danh sách hóa đơn...
        </div>
      ) : filteredBills.length === 0 ? (
        <div
          style={{
            padding: '60px 24px',
            textAlign: 'center',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
            borderRadius: '18px',
          }}
        >
          <Receipt size={42} style={{ color: 'var(--text-secondary)', opacity: 0.5, marginBottom: '12px' }} />
          <h3 style={{ margin: '0 0 6px', color: 'var(--text-primary)' }}>Không có hóa đơn phù hợp</h3>
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary)' }}>
            Khi chủ trọ phát hành hóa đơn mới, thông tin chi tiết và mã QR thanh toán sẽ hiển thị tại đây.
          </p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))',
            gap: '20px',
          }}
        >
          {filteredBills.map((bill) => {
            const meta = STATUS_META[bill.status] || STATUS_META.UNPAID;
            const isPaid = bill.status === 'PAID';
            const isPendingConfirm = bill.status === 'PENDING_CONFIRM';
            const isSepayAuto = bill.paymentMode === 'SEPAY_AUTO';
            const zaloUrl = normalizeZaloUrl(bill.landlordZalo);
            const fbUrl = normalizeFacebookUrl(bill.landlordFacebook);

            return (
              <div
                key={bill.id}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '18px',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                }}
              >
                {/* Top accent bar */}
                <div style={{ height: '4px', background: meta.topBar }} />

                <div style={{ padding: '20px', flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* Header row */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700 }}>
                          Mã hóa đơn: #HDN-{bill.id}
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            background: isSepayAuto ? 'rgba(37,99,235,0.12)' : 'rgba(139,92,246,0.12)',
                            color: isSepayAuto ? '#60a5fa' : '#c084fc',
                          }}
                        >
                          {isSepayAuto ? '⚡ SePay Tự động' : '🏦 QR Chủ trọ'}
                        </span>
                      </div>
                      <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 900, color: 'var(--text-primary)' }}>
                        Kỳ Tháng {bill.monthYear}
                      </h3>
                      <div style={{ fontSize: '12.5px', color: '#60a5fa', fontWeight: 700, marginTop: '2px' }}>
                        Phòng: #{bill.roomId} · HĐ: #{bill.contractId}
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 11px',
                        borderRadius: '10px',
                        fontSize: '11px',
                        fontWeight: 800,
                        background: meta.badgeBg,
                        color: meta.badgeColor,
                        border: `1px solid ${meta.badgeBorder}`,
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {isPaid ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                      {meta.label}
                    </div>
                  </div>

                  {/* Dates */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-color)',
                      background: 'rgba(148, 163, 184, 0.05)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Ngày xuất:</div>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {formatDateVN(bill.issueDate)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Hạn nộp:</div>
                      <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {formatDateVN(bill.dueDate)}
                      </div>
                    </div>
                  </div>

                  {/* Breakdown */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13.5px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: 'var(--text-secondary)' }}>
                        <Home size={14} /> Tiền phòng:
                      </span>
                      <strong style={{ color: 'var(--text-primary)' }}>{formatMoney(bill.roomAmount)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: 'var(--text-secondary)' }}>
                        <Zap size={14} style={{ color: '#eab308' }} /> Tiền điện:
                      </span>
                      <strong style={{ color: 'var(--text-primary)' }}>{formatMoney(bill.electricityAmount)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: 'var(--text-secondary)' }}>
                        <Droplets size={14} style={{ color: '#38bdf8' }} /> Tiền nước:
                      </span>
                      <strong style={{ color: 'var(--text-primary)' }}>{formatMoney(bill.waterAmount)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: 'var(--text-secondary)' }}>
                        <Trash2 size={14} style={{ color: '#34d399' }} /> Tiền rác:
                      </span>
                      <strong style={{ color: Number(bill.garbageAmount) > 0 ? 'var(--text-primary)' : '#10b981' }}>
                        {Number(bill.garbageAmount) > 0 ? formatMoney(bill.garbageAmount) : 'Miễn phí'}
                      </strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: 'var(--text-secondary)' }}>
                        <Wifi size={14} style={{ color: '#818cf8' }} /> Tiền Wifi:
                      </span>
                      <strong style={{ color: Number(bill.wifiAmount) > 0 ? 'var(--text-primary)' : '#818cf8' }}>
                        {Number(bill.wifiAmount) > 0 ? formatMoney(bill.wifiAmount) : 'Miễn phí'}
                      </strong>
                    </div>
                    {Number(bill.otherAmount) > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', color: 'var(--text-secondary)' }}>
                          <Sparkles size={14} style={{ color: '#f59e0b' }} /> {bill.otherDescription || 'Phụ thu khác'}:
                        </span>
                        <strong style={{ color: 'var(--text-primary)' }}>{formatMoney(bill.otherAmount)}</strong>
                      </div>
                    )}
                  </div>

                  {/* Total */}
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '12px',
                      borderTop: '1px dashed var(--border-color)',
                    }}
                  >
                    <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Tổng thanh toán:
                    </span>
                    <span style={{ fontSize: '21px', fontWeight: 900, color: isPaid ? '#10b981' : '#3b82f6' }}>
                      {formatMoney(bill.totalAmount)}
                    </span>
                  </div>

                  {/* Bank summary + Landlord contacts */}
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: '10px',
                      background: 'rgba(148, 163, 184, 0.06)',
                      border: '1px solid var(--border-color)',
                      fontSize: '12.5px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                    }}
                  >
                    <div style={{ color: 'var(--text-secondary)' }}>
                      {isSepayAuto ? (
                        <>
                          Chuyển khoản SePay: <strong style={{ color: 'var(--text-primary)' }}>{bill.bankName || 'BIDV'}</strong>
                          {' · '}STK: <strong style={{ color: 'var(--text-primary)' }}>{bill.bankAccount || '8890014407'}</strong>
                          {' '}({bill.bankOwner || 'LE VU HAO'})
                        </>
                      ) : bill.bankName || bill.bankAccount || bill.bankOwner ? (
                        <>
                          Chủ trọ nhận tiền: <strong style={{ color: 'var(--text-primary)' }}>{bill.bankName || 'Ngân hàng'}</strong>
                          {bill.bankAccount ? <> · STK: <strong style={{ color: 'var(--text-primary)' }}>{bill.bankAccount}</strong></> : null}
                          {bill.bankOwner ? ` (${bill.bankOwner})` : ''}
                        </>
                      ) : bill.qrImageUrl ? (
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                          🏦 Chủ trọ đã đính kèm ảnh QR nhận tiền riêng (bấm xem QR để phóng to)
                        </span>
                      ) : (
                        <span>Chưa có thông tin ngân hàng đính kèm — vui lòng liên hệ chủ trọ.</span>
                      )}
                    </div>

                    {(zaloUrl || fbUrl || bill.landlordEmail) && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', paddingTop: '2px' }}>
                        <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', fontWeight: 600 }}>Liên hệ chủ trọ:</span>
                        {zaloUrl && (
                          <a
                            href={zaloUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 9px',
                              borderRadius: '999px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              background: 'rgba(2, 132, 199, 0.14)',
                              color: '#38bdf8',
                              textDecoration: 'none',
                            }}
                          >
                            <MessageCircle size={12} /> Zalo
                          </a>
                        )}
                        {fbUrl && (
                          <a
                            href={fbUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 9px',
                              borderRadius: '999px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              background: 'rgba(59, 130, 246, 0.14)',
                              color: '#60a5fa',
                              textDecoration: 'none',
                            }}
                          >
                            <ExternalLink size={12} /> Facebook
                          </a>
                        )}
                        {bill.landlordEmail && (
                          <a
                            href={`mailto:${bill.landlordEmail}?subject=${encodeURIComponent(`Thanh toán hóa đơn #HDN-${bill.id} tháng ${bill.monthYear}`)}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 9px',
                              borderRadius: '999px',
                              fontSize: '11.5px',
                              fontWeight: 700,
                              background: 'rgba(239, 68, 68, 0.12)',
                              color: '#f87171',
                              textDecoration: 'none',
                            }}
                          >
                            <Mail size={12} /> Gmail
                          </a>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Pending confirmation info preview */}
                  {isPendingConfirm && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'rgba(2, 132, 199, 0.1)',
                        border: '1px solid rgba(56, 189, 248, 0.3)',
                        fontSize: '12.5px',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: '4px' }}>
                        🔔 Đã gửi yêu cầu xác nhận thanh toán
                        {bill.tenantRequestedConfirmAt ? ` lúc ${formatDateTimeVN(bill.tenantRequestedConfirmAt)}` : ''}
                      </div>
                      {bill.tenantConfirmNote && (
                        <div style={{ color: 'var(--text-secondary)' }}>Ghi chú: {bill.tenantConfirmNote}</div>
                      )}
                      {bill.tenantProofImageUrl && (
                        <button
                          type="button"
                          onClick={() => openZoomModal(bill.tenantProofImageUrl, `Ảnh chuyển khoản #HDN-${bill.id}`, false)}
                          style={{
                            marginTop: '6px',
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                            color: '#60a5fa',
                            fontWeight: 700,
                            fontSize: '12px',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <ZoomIn size={13} /> Xem ảnh chứng từ đã gửi
                        </button>
                      )}
                    </div>
                  )}

                  {bill.note && (
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                      📝 Ghi chú chủ trọ: {bill.note}
                    </div>
                  )}

                  {/* Actions — IMPORTANT: Print receipt ONLY visible when PAID */}
                  <div style={{ marginTop: 'auto', display: 'flex', gap: '10px', paddingTop: '4px' }}>
                    {isPaid ? (
                      <button
                        onClick={() => handlePrintInvoice(bill)}
                        className="btn btn-outline"
                        style={{
                          flex: 1,
                          padding: '11px 14px',
                          fontSize: '13.5px',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          borderColor: 'rgba(16, 185, 129, 0.4)',
                          color: '#10b981',
                        }}
                      >
                        <Printer size={16} /> In biên lai A4
                      </button>
                    ) : (
                      <button
                        onClick={() => handleOpenPayModal(bill)}
                        disabled={loadingQrId === bill.id}
                        className="btn btn-primary"
                        style={{
                          flex: 1,
                          padding: '12px 16px',
                          fontSize: '14px',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px',
                          background: isPendingConfirm
                            ? 'linear-gradient(135deg, #0284c7, #2563eb)'
                            : isSepayAuto
                              ? 'linear-gradient(135deg, #10b981, #059669)'
                              : 'linear-gradient(135deg, #2563eb, #4f46e5)',
                          border: 'none',
                          color: '#ffffff',
                          borderRadius: '12px',
                        }}
                      >
                        <QrCode size={17} />
                        {loadingQrId === bill.id
                          ? 'Đang mở QR...'
                          : isPendingConfirm
                            ? 'Xem QR / Cập nhật xác nhận'
                            : isSepayAuto
                              ? 'Quét Mã VietQR'
                              : 'Thanh toán & Gửi xác nhận'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PAYMENT & QR MODAL */}
      {qrModalData && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.78)',
            backdropFilter: 'blur(6px)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            overflowY: 'auto',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '900px',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '22px',
              boxShadow: '0 24px 60px rgba(0,0,0,0.45)',
              position: 'relative',
              maxHeight: '92vh',
              overflowY: 'auto',
              padding: '26px',
            }}
          >
            {/* Close Button */}
            <button
              onClick={() => setQrModalData(null)}
              aria-label="Đóng"
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={18} />
            </button>

            {/* Modal Header */}
            <div style={{ marginBottom: '20px', paddingRight: '42px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 800,
                  marginBottom: '8px',
                  background:
                    qrModalData.status === 'PAID'
                      ? 'rgba(16, 185, 129, 0.16)'
                      : qrModalData.status === 'PENDING_CONFIRM'
                        ? 'rgba(2, 132, 199, 0.16)'
                        : 'rgba(37, 99, 235, 0.16)',
                  color:
                    qrModalData.status === 'PAID'
                      ? '#10b981'
                      : qrModalData.status === 'PENDING_CONFIRM'
                        ? '#38bdf8'
                        : '#60a5fa',
                }}
              >
                <Sparkles size={14} />
                {qrModalData.status === 'PAID'
                  ? 'THANH TOÁN HOÀN TẤT'
                  : qrModalData.paymentMode === 'SEPAY_AUTO'
                    ? 'CỔNG THANH TOÁN TỰ ĐỘNG VIETQR SEPAY'
                    : 'THANH TOÁN TRỰC TIẾP QUA QR CHỦ TRỌ'}
              </div>
              <h2 style={{ margin: '0 0 4px', fontSize: '22px', fontWeight: 900, color: 'var(--text-primary)' }}>
                {qrModalData.status === 'PAID'
                  ? `Hóa đơn tháng ${qrModalData.monthYear} đã thanh toán!`
                  : `Thanh toán Hóa đơn #HDN-${qrModalData.billId} (Tháng ${qrModalData.monthYear})`}
              </h2>
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-secondary)' }}>
                {qrModalData.status === 'PAID'
                  ? 'Hệ thống đã ghi nhận hoàn tất. Bạn có thể in biên lai A4 để lưu trữ.'
                  : qrModalData.paymentMode === 'SEPAY_AUTO'
                    ? 'Quét mã QR và giữ nguyên nội dung chuyển khoản — SePay tự động xác nhận sau 5–15 giây.'
                    : 'Quét mã QR hoặc chuyển khoản đúng thông tin chủ trọ, sau đó bấm "Gửi yêu cầu xác nhận" bên dưới.'}
              </p>
            </div>

            {qrModalData.status === 'PAID' ? (
              <div style={{ textAlign: 'center', padding: '24px 12px' }}>
                <div
                  style={{
                    width: '72px',
                    height: '72px',
                    borderRadius: '999px',
                    background: 'rgba(16, 185, 129, 0.16)',
                    color: '#10b981',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '14px',
                  }}
                >
                  <CheckCircle2 size={42} />
                </div>
                <p style={{ fontSize: '15px', color: 'var(--text-primary)', marginBottom: '22px' }}>
                  Số tiền <strong>{formatMoney(qrModalData.amount)}</strong> cho hóa đơn kỳ{' '}
                  <strong>{qrModalData.monthYear}</strong> đã được xác nhận thanh toán.
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    onClick={() =>
                      handlePrintInvoice({ ...qrModalData.originalBill, status: 'PAID' })
                    }
                    className="btn btn-primary"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '11px 20px', fontWeight: 800 }}
                  >
                    <Printer size={17} /> In biên lai A4
                  </button>
                  <button
                    onClick={() => setQrModalData(null)}
                    className="btn btn-outline"
                    style={{ padding: '11px 20px', fontWeight: 700 }}
                  >
                    Đóng
                  </button>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                  gap: '22px',
                  alignItems: 'start',
                }}
              >
                {/* LEFT COLUMN: Crisp White QR + Zoom + Transfer Details */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {qrModalData.qrImageUrl ? (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        padding: '18px',
                        borderRadius: '18px',
                        border: '1px solid var(--border-color)',
                        background: 'rgba(148, 163, 184, 0.06)',
                      }}
                    >
                      {/* CRITICAL: .qr-safe-white ensures pure #ffffff even in Dark Mode */}
                      <div
                        className="qr-safe-white"
                        onClick={() =>
                          openZoomModal(
                            qrModalData.qrImageUrl,
                            `Mã QR Thanh toán Hóa đơn #HDN-${qrModalData.billId}`,
                            true
                          )
                        }
                        title="Bấm để phóng to mã QR"
                        style={{
                          padding: '16px',
                          borderRadius: '16px',
                          border: '2px solid #cbd5e1',
                          boxShadow: '0 10px 28px rgba(0,0,0,0.22)',
                          cursor: 'zoom-in',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <img
                          src={qrModalData.qrImageUrl}
                          alt="Mã QR thanh toán"
                          style={{
                            width: '250px',
                            height: '250px',
                            objectFit: 'contain',
                            display: 'block',
                            imageRendering: 'crisp-edges',
                          }}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          type="button"
                          onClick={() =>
                            openZoomModal(
                              qrModalData.qrImageUrl,
                              `Mã QR Thanh toán Hóa đơn #HDN-${qrModalData.billId}`,
                              true
                            )
                          }
                          className="btn btn-outline"
                          style={{
                            padding: '7px 12px',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <ZoomIn size={14} /> Phóng to QR
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadImage(
                              qrModalData.qrImageUrl,
                              `QR-HoaDon-${qrModalData.billId}.png`
                            )
                          }
                          className="btn btn-outline"
                          style={{
                            padding: '7px 12px',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          <Download size={14} /> Tải ảnh QR
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '20px',
                        borderRadius: '14px',
                        border: '1px dashed var(--border-color)',
                        textAlign: 'center',
                        color: 'var(--text-secondary)',
                        fontSize: '13.5px',
                      }}
                    >
                      Chủ trọ chưa tải ảnh QR — vui lòng chuyển khoản theo thông tin tài khoản bên dưới hoặc liên hệ trực tiếp chủ trọ.
                    </div>
                  )}

                  {/* Bank Transfer Info Box */}
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '16px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      fontSize: '13.5px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Building2 size={14} /> Ngân hàng:
                      </span>
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {qrModalData.bankName || 'Chưa cung cấp'}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <CreditCard size={14} /> Số tài khoản:
                      </span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <strong style={{ color: '#60a5fa', fontSize: '14.5px' }}>
                          {qrModalData.bankAccount || 'Chưa cung cấp'}
                        </strong>
                        {qrModalData.bankAccount && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(qrModalData.bankAccount, 'Số tài khoản')}
                            style={{
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-card)',
                              color: 'var(--text-primary)',
                              borderRadius: '6px',
                              padding: '3px 7px',
                              cursor: 'pointer',
                            }}
                            title="Sao chép STK"
                          >
                            <Copy size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <User size={14} /> Chủ tài khoản:
                      </span>
                      <strong style={{ color: 'var(--text-primary)' }}>
                        {qrModalData.accountHolder || 'Chưa cung cấp'}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Số tiền cần chuyển:</span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <strong style={{ color: '#10b981', fontSize: '16px', fontWeight: 900 }}>
                          {formatMoney(qrModalData.amount)}
                        </strong>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(String(qrModalData.amount), 'Số tiền')}
                          style={{
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                            borderRadius: '6px',
                            padding: '3px 7px',
                            cursor: 'pointer',
                          }}
                          title="Sao chép số tiền"
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'rgba(37, 99, 235, 0.12)',
                        border: '1px solid rgba(59, 130, 246, 0.3)',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Nội dung chuyển khoản:</div>
                        <strong style={{ color: '#60a5fa', fontSize: '15px', letterSpacing: '0.5px' }}>
                          {qrModalData.paymentCode}
                        </strong>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(qrModalData.paymentCode, 'Nội dung chuyển khoản')}
                        className="btn btn-primary"
                        style={{ padding: '6px 10px', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                      >
                        <Copy size={13} /> Copy
                      </button>
                    </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: Contacts + Confirmation Request + Auto Check */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  {/* Landlord Contact Channels */}
                  {(qrModalData.landlordZalo || qrModalData.landlordFacebook || qrModalData.landlordEmail) && (
                    <div
                      style={{
                        padding: '14px 16px',
                        borderRadius: '16px',
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-primary)',
                      }}
                    >
                      <div style={{ fontSize: '13px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '10px' }}>
                        📞 Kênh liên hệ Chủ trọ đính kèm
                      </div>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        {normalizeZaloUrl(qrModalData.landlordZalo) && (
                          <a
                            href={normalizeZaloUrl(qrModalData.landlordZalo)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '8px 12px',
                              borderRadius: '10px',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              background: 'rgba(2, 132, 199, 0.15)',
                              color: '#38bdf8',
                              border: '1px solid rgba(56, 189, 248, 0.3)',
                              textDecoration: 'none',
                            }}
                          >
                            <MessageCircle size={14} /> Zalo: {qrModalData.landlordZalo}
                          </a>
                        )}
                        {normalizeFacebookUrl(qrModalData.landlordFacebook) && (
                          <a
                            href={normalizeFacebookUrl(qrModalData.landlordFacebook)}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '8px 12px',
                              borderRadius: '10px',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              background: 'rgba(59, 130, 246, 0.15)',
                              color: '#60a5fa',
                              border: '1px solid rgba(96, 165, 250, 0.3)',
                              textDecoration: 'none',
                            }}
                          >
                            <ExternalLink size={14} /> Facebook
                          </a>
                        )}
                        {qrModalData.landlordEmail && (
                          <a
                            href={`mailto:${qrModalData.landlordEmail}?subject=${encodeURIComponent(`Xác nhận thanh toán #HDN-${qrModalData.billId}`)}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '8px 12px',
                              borderRadius: '10px',
                              fontSize: '12.5px',
                              fontWeight: 700,
                              background: 'rgba(239, 68, 68, 0.14)',
                              color: '#f87171',
                              border: '1px solid rgba(248, 113, 113, 0.3)',
                              textDecoration: 'none',
                            }}
                          >
                            <Mail size={14} /> {qrModalData.landlordEmail}
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Status Notice */}
                  {qrModalData.status === 'PENDING_CONFIRM' ? (
                    <div
                      style={{
                        padding: '14px 16px',
                        borderRadius: '14px',
                        background: 'rgba(2, 132, 199, 0.14)',
                        border: '1px solid rgba(56, 189, 248, 0.35)',
                        fontSize: '13px',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <div style={{ fontWeight: 800, color: '#38bdf8', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ShieldCheck size={16} /> Đang chờ Chủ trọ xác nhận thanh toán
                      </div>
                      Hệ thống đã gửi thông báo và chứng từ tới chủ trọ. Ngay khi chủ trọ bấm duyệt (hoặc SePay khớp giao dịch), màn hình này sẽ tự cập nhật thành <strong>ĐÃ THANH TOÁN</strong>.
                    </div>
                  ) : qrModalData.paymentMode === 'SEPAY_AUTO' ? (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: '14px',
                        background: 'rgba(16, 185, 129, 0.1)',
                        border: '1px solid rgba(16, 185, 129, 0.28)',
                        fontSize: '12.5px',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <strong>⚡ Cơ chế SePay Tự động:</strong> Chỉ cần chuyển khoản đúng số tiền &amp; nội dung <strong>{qrModalData.paymentCode}</strong>, hệ thống tự động đối soát mỗi 4 giây. Nếu cần chủ trọ duyệt thủ công, bạn vẫn có thể gửi yêu cầu kèm ảnh biên lai bên dưới.
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: '14px',
                        background: 'rgba(245, 158, 11, 0.1)',
                        border: '1px solid rgba(245, 158, 11, 0.3)',
                        fontSize: '12.5px',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <strong>📌 Quy trình QR cá nhân Chủ trọ:</strong> Sau khi chuyển khoản qua ứng dụng ngân hàng, vui lòng đính kèm ảnh chụp màn hình giao dịch (khuyến khích) và bấm nút <strong>Gửi yêu cầu xác nhận</strong> để chủ trọ duyệt hóa đơn.
                    </div>
                  )}

                  {/* Tenant Send Payment Confirmation Request Form */}
                  <div
                    style={{
                      padding: '16px',
                      borderRadius: '16px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '12px',
                    }}
                  >
                    <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '7px' }}>
                      <Send size={15} style={{ color: '#38bdf8' }} />
                      {qrModalData.status === 'PENDING_CONFIRM'
                        ? 'Cập nhật lại ghi chú / ảnh chuyển khoản'
                        : 'Tôi đã chuyển khoản — Gửi yêu cầu xác nhận'}
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '5px' }}>
                        Ghi chú gửi chủ trọ (tùy chọn)
                      </label>
                      <textarea
                        rows={2}
                        value={confirmNote}
                        onChange={(e) => setConfirmNote(e.target.value)}
                        placeholder="Ví dụ: Đã chuyển 5.000.000đ lúc 19:20 từ tài khoản Vietcombank..."
                        style={{
                          width: '100%',
                          padding: '9px 11px',
                          borderRadius: '10px',
                          border: '1px solid var(--border-color)',
                          background: 'var(--bg-card)',
                          color: 'var(--text-primary)',
                          fontSize: '13px',
                          resize: 'vertical',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>

                    <div>
                      <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                        Ảnh chụp biên lai chuyển khoản (khuyến khích)
                      </label>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 13px',
                            borderRadius: '10px',
                            border: '1px dashed var(--border-color)',
                            background: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <Upload size={14} /> {confirmProofImage ? 'Đổi ảnh biên lai' : 'Tải ảnh chuyển khoản'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProofFileChange}
                            style={{ display: 'none' }}
                          />
                        </label>
                        {confirmProofImage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openZoomModal(confirmProofImage, 'Ảnh biên lai chuyển khoản của bạn', false)}
                              className="btn btn-outline"
                              style={{ padding: '6px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                            >
                              <ZoomIn size={13} /> Xem trước
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmProofImage('')}
                              className="btn btn-outline"
                              style={{ padding: '6px 10px', fontSize: '12px', color: '#f87171' }}
                            >
                              Xóa ảnh
                            </button>
                          </>
                        )}
                      </div>
                      {confirmProofImage && (
                        <div style={{ marginTop: '8px' }}>
                          <img
                            src={confirmProofImage}
                            alt="Minh chứng chuyển khoản"
                            onClick={() => openZoomModal(confirmProofImage, 'Ảnh biên lai chuyển khoản của bạn', false)}
                            style={{
                              maxHeight: '110px',
                              borderRadius: '10px',
                              border: '1px solid var(--border-color)',
                              cursor: 'zoom-in',
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleRequestConfirmation}
                      disabled={submittingConfirm}
                      className="btn btn-primary"
                      style={{
                        width: '100%',
                        padding: '11px 16px',
                        fontSize: '13.5px',
                        fontWeight: 800,
                        background: 'linear-gradient(135deg, #2563eb, #0284c7)',
                        border: 'none',
                        color: '#ffffff',
                        borderRadius: '12px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                      }}
                    >
                      <Send size={15} />
                      {submittingConfirm
                        ? 'Đang gửi yêu cầu...'
                        : qrModalData.status === 'PENDING_CONFIRM'
                          ? 'Cập nhật yêu cầu xác nhận'
                          : 'Gửi yêu cầu xác nhận thanh toán'}
                    </button>
                  </div>

                  {/* Manual Refresh Check */}
                  <button
                    type="button"
                    onClick={handleCheckStatusNow}
                    disabled={checkingStatus}
                    className="btn btn-outline"
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      fontSize: '13px',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                    }}
                  >
                    <RefreshCw size={15} className={checkingStatus ? 'animate-spin' : ''} />
                    {checkingStatus ? 'Đang kiểm tra trạng thái...' : 'Kiểm tra trạng thái thanh toán ngay'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FULLSCREEN QR / IMAGE ZOOM LIGHTBOX */}
      {zoomImage && (
        <div
          onClick={() => setZoomImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(2, 6, 23, 0.9)',
            backdropFilter: 'blur(8px)',
            zIndex: 2000,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          {/* Toolbar */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              width: '100%',
              maxWidth: '640px',
              marginBottom: '14px',
              color: '#ffffff',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontWeight: 800, fontSize: '15px' }}>{zoomImage.title || 'Xem ảnh phóng to'}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))))}
                style={{
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
                title="Thu nhỏ"
              >
                <ZoomOut size={16} />
              </button>
              <span style={{ fontSize: '12.5px', fontWeight: 700, minWidth: '46px', textAlign: 'center' }}>
                {Math.round(zoomScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoomScale((s) => Math.min(2.5, Number((s + 0.25).toFixed(2))))}
                style={{
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
                title="Phóng to"
              >
                <ZoomIn size={16} />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(1)}
                style={{
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(255,255,255,0.2)',
                  background: 'rgba(255,255,255,0.1)',
                  color: '#fff',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
                title="Đặt lại kích thước"
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                onClick={() => handleDownloadImage(zoomImage.src, 'qr-phong-tro.png')}
                style={{
                  padding: '7px 12px',
                  borderRadius: '9px',
                  border: '1px solid rgba(16,185,129,0.5)',
                  background: 'rgba(16,185,129,0.22)',
                  color: '#34d399',
                  fontWeight: 700,
                  fontSize: '12.5px',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                }}
              >
                <Download size={15} /> Tải về
              </button>
              <button
                type="button"
                onClick={() => setZoomImage(null)}
                style={{
                  padding: '7px 10px',
                  borderRadius: '9px',
                  border: '1px solid rgba(255,255,255,0.25)',
                  background: 'rgba(239,68,68,0.25)',
                  color: '#fecaca',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
                title="Đóng"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Image Frame */}
          <div
            onClick={(e) => e.stopPropagation()}
            className={zoomImage.isQr ? 'qr-safe-white' : undefined}
            style={{
              maxWidth: '92vw',
              maxHeight: '80vh',
              overflow: 'auto',
              padding: zoomImage.isQr ? '22px' : '10px',
              borderRadius: '20px',
              background: zoomImage.isQr ? '#ffffff' : '#0f172a',
              border: '2px solid rgba(255,255,255,0.2)',
              boxShadow: '0 25px 70px rgba(0,0,0,0.6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <img
              src={zoomImage.src}
              alt={zoomImage.title || 'Zoom view'}
              style={{
                width: zoomImage.isQr ? `${Math.round(380 * zoomScale)}px` : 'auto',
                maxWidth: zoomScale === 1 ? '82vw' : 'none',
                maxHeight: zoomScale === 1 ? '72vh' : 'none',
                transform: zoomImage.isQr ? 'none' : `scale(${zoomScale})`,
                transformOrigin: 'center center',
                objectFit: 'contain',
                display: 'block',
                borderRadius: '8px',
              }}
            />
          </div>
          <div style={{ marginTop: '10px', color: '#94a3b8', fontSize: '12.5px' }}>
            Bấm ra ngoài hoặc nhấn Esc để đóng
          </div>
        </div>
      )}
    </div>
  );
}
