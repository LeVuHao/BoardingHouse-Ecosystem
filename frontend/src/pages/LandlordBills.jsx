import React, { useState, useEffect, useMemo } from 'react';
import { billingApi, contractApi } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { formatMoney, numberToWordsVN } from '../utils/billingUtils';
import { escapeHtml } from '../utils/htmlEscape';
import LandlordCreateBill from './LandlordCreateBill';
import toast from 'react-hot-toast';
import {
  Receipt, CheckCircle, AlertCircle, QrCode, Printer, Search,
  RefreshCw, X, BellRing, ZoomIn, RotateCcw, Image as ImageIcon, Pencil
} from 'lucide-react';

const LandlordBills = ({ embedded = false }) => {
  const { user } = useAuth();
  const [bills, setBills] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('list');
  const [filterStatus, setFilterStatus] = useState('ALL'); // 'ALL' | 'PENDING_CONFIRM' | 'UNPAID' | 'PAID'
  const [search, setSearch] = useState('');

  const [previewModalBill, setPreviewModalBill] = useState(null);
  const [zoomImageUrl, setZoomImageUrl] = useState(null);
  const [editingBill, setEditingBill] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditModal = (bill) => {
    setEditingBill(bill);
    setEditForm({
      roomAmount: bill.roomAmount ?? 0,
      electricityAmount: bill.electricityAmount ?? 0,
      waterAmount: bill.waterAmount ?? 0,
      garbageAmount: bill.garbageAmount ?? 0,
      wifiAmount: bill.wifiAmount ?? 0,
      otherAmount: bill.otherAmount ?? 0,
      otherDescription: bill.otherDescription || '',
      dueDate: bill.dueDate || '',
      note: bill.note || ''
    });
  };

  const handleSaveEditBill = async (e) => {
    e.preventDefault();
    if (!editingBill) return;
    const total = ['roomAmount', 'electricityAmount', 'waterAmount', 'garbageAmount', 'wifiAmount', 'otherAmount']
      .reduce((sum, key) => sum + (Number(editForm[key]) || 0), 0);
    if (total <= 0) {
      toast.error('Tổng tiền hóa đơn phải lớn hơn 0 đ');
      return;
    }
    setSavingEdit(true);
    try {
      const res = await billingApi.updateBill(editingBill.id, {
        roomAmount: Number(editForm.roomAmount) || 0,
        electricityAmount: Number(editForm.electricityAmount) || 0,
        waterAmount: Number(editForm.waterAmount) || 0,
        garbageAmount: Number(editForm.garbageAmount) || 0,
        wifiAmount: Number(editForm.wifiAmount) || 0,
        otherAmount: Number(editForm.otherAmount) || 0,
        otherDescription: editForm.otherDescription || null,
        dueDate: editForm.dueDate || editingBill.dueDate,
        note: editForm.note || null
      });
      const updated = res.data;
      setBills(prev => prev.map(b => b.id === editingBill.id ? updated : b));
      if (previewModalBill && previewModalBill.id === editingBill.id) {
        setPreviewModalBill(updated);
      }
      toast.success(`✓ Đã điều chỉnh số tiền hóa đơn #HDN-${editingBill.id}!`);
      setEditingBill(null);
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Lỗi cập nhật số tiền hóa đơn');
    } finally {
      setSavingEdit(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [billsRes, contractsRes] = await Promise.all([
        billingApi.getLandlordBills(),
        contractApi.getLandlordContracts().catch(() => ({ data: [] }))
      ]);
      setBills(billsRes.data || []);
      setContracts(contractsRes.data || []);
    } catch (err) {
      console.error('Lỗi tải dữ liệu hóa đơn:', err);
      toast.error('Không thể tải danh sách hóa đơn');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = useMemo(() => {
    const totalCount = bills.length;
    const paidBills = bills.filter(b => b.status === 'PAID');
    const pendingConfirmBills = bills.filter(b => b.status === 'PENDING_CONFIRM');
    const unpaidBills = bills.filter(b => b.status !== 'PAID');

    const totalPaidAmount = paidBills.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0);
    const totalUnpaidAmount = unpaidBills.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0);
    const totalAmount = totalPaidAmount + totalUnpaidAmount;

    return {
      totalCount,
      paidCount: paidBills.length,
      pendingConfirmCount: pendingConfirmBills.length,
      unpaidCount: unpaidBills.length,
      totalPaidAmount,
      totalUnpaidAmount,
      totalAmount,
      collectionRate: totalAmount > 0 ? Math.round((totalPaidAmount / totalAmount) * 100) : 0
    };
  }, [bills]);

  const filteredBills = useMemo(() => {
    return bills.filter(b => {
      if (filterStatus === 'PAID' && b.status !== 'PAID') return false;
      if (filterStatus === 'PENDING_CONFIRM' && b.status !== 'PENDING_CONFIRM') return false;
      if (filterStatus === 'UNPAID' && b.status === 'PAID') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchRoom = String(b.roomId).includes(q) || `mp-${b.roomId}`.includes(q);
        const matchId = String(b.id).includes(q) || `hdn-${b.id}`.includes(q);
        const matchMonth = (b.monthYear || '').toLowerCase().includes(q);
        const matchContract = String(b.contractId).includes(q);
        return matchRoom || matchId || matchMonth || matchContract;
      }
      return true;
    });
  }, [bills, filterStatus, search]);

  const handleUpdateStatus = async (billId, newStatus) => {
    const actionText = newStatus === 'PAID'
      ? 'xác nhận ĐÃ THU ĐỦ TIỀN'
      : 'trả về trạng thái CHƯA THU TIỀN';
    if (!window.confirm(`Bạn có chắc chắn muốn ${actionText} cho hóa đơn #HDN-${billId}?`)) return;

    try {
      await billingApi.updateBillStatus(billId, newStatus);
      toast.success(newStatus === 'PAID' ? '✓ Đã xác nhận thu tiền thành công!' : 'Đã cập nhật lại trạng thái chưa thu!');
      setBills(prev => prev.map(b => b.id === billId ? { ...b, status: newStatus } : b));
      if (previewModalBill && previewModalBill.id === billId) {
        setPreviewModalBill(prev => ({ ...prev, status: newStatus }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Lỗi cập nhật trạng thái hóa đơn');
    }
  };

  const handlePrintInvoice = (bill) => {
    const isPaid = bill.status === 'PAID';
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Trình duyệt đã chặn popup. Vui lòng cho phép popup để in biên lai!');
      return;
    }

    const contract = contracts.find(c => String(c.id) === String(bill.contractId));
    const tenantName = escapeHtml(contract?.tenantName || `Khách thuê ID #${bill.tenantId}`);
    const tenantPhone = escapeHtml(contract?.tenantPhone || 'Theo hợp đồng');
    const landlordName = escapeHtml(user?.fullName || bill.bankOwner || 'Chủ nhà trọ Roomily');
    const roomTitle = escapeHtml(contract?.roomNumber ? `Phòng ${contract.roomNumber}` : `Phòng #${bill.roomId}`);
    const propertyTitle = escapeHtml(contract?.propertyTitle || 'Hệ thống Quản lý Nhà trọ Roomily');

    const printDate = new Date().toLocaleDateString('vi-VN');
    const issueDateStr = bill.issueDate ? new Date(bill.issueDate).toLocaleDateString('vi-VN') : (bill.createdAt ? new Date(bill.createdAt).toLocaleDateString('vi-VN') : printDate);
    const dueDateStr = bill.dueDate ? new Date(bill.dueDate).toLocaleDateString('vi-VN') : 'Theo thỏa thuận';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Bien_Lai_Thu_Tien_Tro_HDN_${bill.id}</title>
        <style>
          @page { size: A4 portrait; margin: 15mm; }
          * { box-sizing: border-box; }
          body { font-family: 'Times New Roman', Times, serif; color: #111; background: #fff; margin: 0; padding: 20px; font-size: 13pt; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
          .brand { font-size: 19pt; font-weight: bold; color: #2563eb; }
          .brand-sub { font-size: 9.5pt; color: #64748b; font-family: sans-serif; }
          .receipt-title { text-align: center; margin: 25px 0 15px; }
          .receipt-title h1 { font-size: 21pt; font-weight: bold; margin: 0; text-transform: uppercase; color: #0f172a; }
          .receipt-title p { font-size: 11pt; color: #475569; font-style: italic; margin: 4px 0 0; }
          .meta-info { display: grid; grid-template-columns: 1.2fr 1fr; gap: 12px; background: #f8fafc; padding: 14px 18px; border-radius: 8px; border: 1px solid #e2e8f0; margin-bottom: 25px; font-size: 11pt; }
          table.billing-table { width: 100%; border-collapse: collapse; margin-bottom: 25px; }
          table.billing-table th, table.billing-table td { border: 1px solid #cbd5e1; padding: 10px 14px; text-align: left; }
          table.billing-table th { background-color: #f1f5f9; font-weight: bold; font-size: 11pt; }
          table.billing-table .text-right { text-align: right; }
          table.billing-table .total-row td { font-size: 12.5pt; font-weight: bold; background-color: #eff6ff; color: #1e3a8a; }
          .status-stamp { display: inline-block; padding: 4px 12px; border-radius: 6px; font-weight: bold; font-size: 10pt; text-transform: uppercase; }
          .stamp-paid { background: #dcfce7; color: #15803d; border: 1.5px solid #22c55e; }
          .stamp-unpaid { background: #fef3c7; color: #b45309; border: 1.5px solid #f59e0b; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; text-align: center; margin-top: 40px; page-break-inside: avoid; }
          .sig-box { font-size: 11.5pt; }
          .sig-box em { font-size: 9.5pt; color: #64748b; }
          .sig-space { height: 75px; display: flex; align-items: center; justify-content: center; }
          .watermark-badge { display: inline-block; padding: 4px 12px; border: 1.5px dashed #22c55e; color: #16a34a; font-weight: bold; font-size: 10pt; border-radius: 4px; transform: rotate(-5deg); }
          @media print { .no-print { display: none !important; } body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">ROOMILY ECOSYSTEM</div>
            <div class="brand-sub">Hệ sinh thái Nhà trọ & Căn hộ cho thuê</div>
          </div>
          <div style="text-align: right; font-size: 10pt; color: #475569;">
            <div>Khu trọ: ${propertyTitle}</div>
            <div>Chủ trọ: ${landlordName}</div>
          </div>
        </div>
        <div class="receipt-title">
          <h1>HÓA ĐƠN THU TIỀN PHÒNG TRỌ</h1>
          <p>Mã hóa đơn: #HDN-${bill.id} • Kỳ cước: Tháng ${bill.monthYear}</p>
        </div>
        <div class="meta-info">
          <div>
            <div><strong>Khách thuê:</strong> ${tenantName}</div>
            <div><strong>Số điện thoại:</strong> ${tenantPhone}</div>
            <div><strong>Phòng:</strong> ${roomTitle} (HĐ: #${bill.contractId})</div>
          </div>
          <div>
            <div><strong>Ngày xuất HĐ:</strong> ${issueDateStr}</div>
            <div><strong>Hạn nộp tiền:</strong> ${dueDateStr}</div>
            <div><strong>Trạng thái: </strong><span class="status-stamp ${isPaid ? 'stamp-paid' : 'stamp-unpaid'}">${isPaid ? '✓ ĐÃ THANH TOÁN' : '⏳ CHƯA THANH TOÁN'}</span></div>
          </div>
        </div>
        <table class="billing-table">
          <thead>
            <tr>
              <th style="width: 8%; text-align: center;">STT</th>
              <th>Khoản mục chi phí</th>
              <th style="width: 25%;">Chi tiết / Ghi chú</th>
              <th class="text-right" style="width: 25%;">Thành tiền (VNĐ)</th>
            </tr>
          </thead>
          <tbody>
            <tr><td style="text-align: center;">1</td><td><strong>Tiền thuê phòng</strong></td><td>Kỳ tháng ${bill.monthYear}</td><td class="text-right">${formatMoney(bill.roomAmount)}</td></tr>
            <tr><td style="text-align: center;">2</td><td><strong>Tiền điện sinh hoạt</strong></td><td>Chỉ số công tơ thực tế</td><td class="text-right">${Number(bill.electricityAmount) > 0 ? formatMoney(bill.electricityAmount) : '0 đ'}</td></tr>
            <tr><td style="text-align: center;">3</td><td><strong>Tiền nước sinh hoạt</strong></td><td>Khối nước / Định mức</td><td class="text-right">${Number(bill.waterAmount) > 0 ? formatMoney(bill.waterAmount) : '0 đ'}</td></tr>
            <tr><td style="text-align: center;">4</td><td><strong>Tiền rác & vệ sinh</strong></td><td>${Number(bill.garbageAmount) > 0 ? 'Phí thu gom' : 'Miễn phí'}</td><td class="text-right">${Number(bill.garbageAmount) > 0 ? formatMoney(bill.garbageAmount) : '0 đ (Miễn phí)'}</td></tr>
            <tr><td style="text-align: center;">5</td><td><strong>Mạng Wifi Internet</strong></td><td>${Number(bill.wifiAmount) > 0 ? 'Phí đường truyền' : 'Bao trọn gói'}</td><td class="text-right">${Number(bill.wifiAmount) > 0 ? formatMoney(bill.wifiAmount) : '0 đ (Miễn phí)'}</td></tr>
            ${Number(bill.otherAmount) > 0 ? `<tr><td style="text-align: center;">6</td><td><strong>Phụ phí: ${escapeHtml(bill.otherDescription || 'Phát sinh')}</strong></td><td>Dịch vụ bổ sung</td><td class="text-right">${formatMoney(bill.otherAmount)}</td></tr>` : ''}
            <tr class="total-row"><td colspan="3" style="text-align: right; padding-right: 15px;">TỔNG CỘNG THANH TOÁN:</td><td class="text-right">${formatMoney(bill.totalAmount)}</td></tr>
          </tbody>
        </table>
        <div style="font-size: 11pt; color: #1e293b; margin-bottom: 20px;">
          <strong>Số tiền viết bằng chữ:</strong> <em>${numberToWordsVN(bill.totalAmount)}</em>
        </div>
        <div class="signatures">
          <div class="sig-box">
            <strong>NGƯỜI THUÊ PHÒNG</strong><br/><em>(Ký, ghi rõ họ tên)</em>
            <div class="sig-space">${isPaid ? '<span class="watermark-badge">✓ ĐÃ NỘP TIỀN</span>' : ''}</div>
            <strong>${tenantName}</strong>
          </div>
          <div class="sig-box">
            <strong>CHỦ NHÀ TRỌ / BÊN THU TIỀN</strong><br/><em>(Ký, ghi rõ họ tên)</em>
            <div class="sig-space">${isPaid ? '<span class="watermark-badge" style="border-color: #2563eb; color: #2563eb;">✓ ĐÃ XÁC NHẬN THU ĐỦ</span>' : ''}</div>
            <strong>${landlordName}</strong>
          </div>
        </div>
        <div class="no-print" style="text-align: center; margin-top: 35px; padding-top: 20px; border-top: 1px dashed #cbd5e1;">
          <button onclick="window.print()" style="padding: 12px 28px; background: #2563eb; color: #fff; border: none; border-radius: 8px; font-size: 15px; font-weight: bold; cursor: pointer;">🖨️ Nhấn vào đây để In hoặc Lưu PDF (A4)</button>
        </div>
      </body>
      </html>
    `;
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div style={{ padding: embedded ? '0' : '24px 0', maxWidth: 1200, margin: '0 auto' }}>
      {/* TOP HEADER */}
      <div style={{
        background: 'var(--bg-card)', borderRadius: '16px', padding: '24px 28px',
        border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-card)',
        marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px'
      }}>
        <div>
          <h2 style={{ margin: '0 0 6px 0', fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)' }}>
            Quản Lý Hóa Đơn & Thu Phí Tiền Trọ
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '13.5px' }}>
            Lập hóa đơn đính kèm QR cá nhân hoặc SePay tự động, nhận yêu cầu xác nhận từ người thuê và đối soát thu tiền.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <button
            onClick={() => setViewMode(viewMode === 'list' ? 'create' : 'list')}
            className="btn btn-primary"
            style={{
              padding: '9px 18px', fontWeight: 700, fontSize: '13.5px',
              background: viewMode === 'list' ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'var(--bg-primary)',
              color: viewMode === 'list' ? '#ffffff' : 'var(--text-primary)',
              borderColor: viewMode === 'list' ? '#2563eb' : 'var(--border-color)'
            }}
          >
            {viewMode === 'list' ? '+ Lập hóa đơn mới' : '← Quay lại danh sách'}
          </button>
          <button
            onClick={loadData}
            className="btn btn-outline"
            style={{ padding: '9px 16px', fontWeight: 600, fontSize: '13.5px' }}
          >
            <RefreshCw size={14} style={{ marginRight: 6 }} /> Làm mới
          </button>
        </div>
      </div>

      {viewMode === 'create' ? (
        <LandlordCreateBill
          embedded={true}
          onCreated={() => {
            setViewMode('list');
            loadData();
          }}
          onCancel={() => setViewMode('list')}
        />
      ) : (
        <>
          {/* KPI CARDS */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px 22px', border: '1px solid var(--border-color)', boxShadow: 'var(--shadow-card)' }}>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                Tổng hóa đơn đã xuất
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: 'var(--text-primary)' }}>{stats.totalCount} hóa đơn</div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Tổng cước: <strong style={{ color: 'var(--text-primary)' }}>{formatMoney(stats.totalAmount)}</strong>
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px 22px', border: '1px solid rgba(59, 130, 246, 0.35)', boxShadow: 'var(--shadow-card)' }}>
              <div style={{ fontSize: '12px', color: '#3b82f6', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                Khách báo đã chuyển khoản
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#3b82f6' }}>{stats.pendingConfirmCount} yêu cầu</div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Cần chủ trọ đối soát & bấm xác nhận
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px 22px', border: '1px solid rgba(16, 185, 129, 0.35)', boxShadow: 'var(--shadow-card)' }}>
              <div style={{ fontSize: '12px', color: '#10b981', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                Đã thanh toán ({stats.collectionRate}%)
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#10b981' }}>{stats.paidCount} hóa đơn</div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Đã thu: <strong style={{ color: '#10b981' }}>{formatMoney(stats.totalPaidAmount)}</strong>
              </div>
            </div>

            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '18px 22px', border: '1px solid rgba(239, 68, 68, 0.35)', boxShadow: 'var(--shadow-card)' }}>
              <div style={{ fontSize: '12px', color: '#ef4444', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                Chưa thu xong
              </div>
              <div style={{ fontSize: '24px', fontWeight: 900, color: '#ef4444' }}>{stats.unpaidCount} hóa đơn</div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Còn phải thu: <strong style={{ color: '#ef4444' }}>{formatMoney(stats.totalUnpaidAmount)}</strong>
              </div>
            </div>
          </div>

          {/* FILTER & SEARCH */}
          <div style={{
            background: 'var(--bg-card)', borderRadius: '16px', padding: '16px 20px',
            border: '1px solid var(--border-color)', marginBottom: '20px',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px'
          }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {[
                { id: 'ALL', label: `Tất cả (${stats.totalCount})` },
                { id: 'PENDING_CONFIRM', label: `🔔 Chờ xác nhận (${stats.pendingConfirmCount})` },
                { id: 'UNPAID', label: `Chưa thu (${stats.unpaidCount})` },
                { id: 'PAID', label: `Đã thu (${stats.paidCount})` },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setFilterStatus(tab.id)}
                  style={{
                    padding: '7px 14px', borderRadius: '8px', border: '1px solid',
                    borderColor: filterStatus === tab.id ? '#2563eb' : 'var(--border-color)',
                    background: filterStatus === tab.id ? '#2563eb' : 'var(--bg-primary)',
                    color: filterStatus === tab.id ? '#ffffff' : 'var(--text-primary)',
                    fontSize: '13px', fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div style={{ width: '280px', position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-secondary)' }} />
              <input
                type="text"
                placeholder="Tìm mã HĐ, mã phòng..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{
                  width: '100%', padding: '9px 12px 9px 34px', borderRadius: '8px',
                  border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
                  color: 'var(--text-primary)', fontSize: '13px', outline: 'none', boxSizing: 'border-box'
                }}
              />
            </div>
          </div>

          {/* BILLS TABLE */}
          {loading ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>Đang tải danh sách hóa đơn...</div>
          ) : filteredBills.length === 0 ? (
            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', padding: '60px 20px', textAlign: 'center', border: '1px solid var(--border-color)' }}>
              <Receipt size={44} style={{ opacity: 0.3, marginBottom: 12, color: 'var(--text-secondary)' }} />
              <h4 style={{ margin: '0 0 6px 0', fontSize: '17px', fontWeight: 800, color: 'var(--text-primary)' }}>
                Chưa có hóa đơn nào trong mục này
              </h4>
            </div>
          ) : (
            <div style={{ background: 'var(--bg-card)', borderRadius: '16px', border: '1px solid var(--border-color)', overflowX: 'auto', boxShadow: 'var(--shadow-card)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13.5px' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-primary)', borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '12px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '14px 16px', fontWeight: 700 }}>Mã HĐN</th>
                    <th style={{ padding: '14px 16px', fontWeight: 700 }}>Phòng & Khách</th>
                    <th style={{ padding: '14px 16px', fontWeight: 700 }}>Kỳ thu & Phương thức</th>
                    <th style={{ padding: '14px 16px', fontWeight: 700 }}>Tổng tiền</th>
                    <th style={{ padding: '14px 16px', fontWeight: 700 }}>Trạng thái</th>
                    <th style={{ padding: '14px 16px', fontWeight: 700, textAlign: 'right' }}>Thao tác xác nhận</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBills.map((b) => {
                    const isPaid = b.status === 'PAID';
                    const isPendingConfirm = b.status === 'PENDING_CONFIRM';
                    const isOverdue = !isPaid && !isPendingConfirm && b.dueDate && new Date(b.dueDate) < new Date();
                    const contract = contracts.find(c => String(c.id) === String(b.contractId));

                    return (
                      <tr
                        key={b.id}
                        style={{
                          borderBottom: '1px solid var(--border-color)',
                          background: isPendingConfirm ? 'rgba(59, 130, 246, 0.05)' : 'transparent'
                        }}
                      >
                        <td style={{ padding: '14px 16px', fontWeight: 800, color: 'var(--text-primary)' }}>
                          #HDN-{b.id}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                            {contract?.roomNumber ? `Phòng ${contract.roomNumber}` : `Phòng #${b.roomId}`}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                            {contract?.tenantName || `Khách #${b.tenantId}`} · HĐ #{b.contractId}
                          </div>
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ fontWeight: 700, color: '#3b82f6' }}>Tháng {b.monthYear}</div>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                            {b.paymentMode === 'SEPAY_AUTO' ? '⚡ SePay tự động' : '📸 QR / STK Chủ trọ'}
                            {' · Hạn: '}
                            <span style={{ color: isOverdue ? '#ef4444' : 'inherit', fontWeight: isOverdue ? 700 : 500 }}>
                              {b.dueDate ? new Date(b.dueDate).toLocaleDateString('vi-VN') : '—'}
                            </span>
                          </div>
                          {b.tenantConfirmNote && (
                            <div style={{ fontSize: 11.5, color: '#3b82f6', marginTop: 4 }}>
                              💬 Khách nhắn: "{b.tenantConfirmNote}"
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px', fontWeight: 900, color: isPaid ? '#10b981' : '#ef4444', fontSize: '15px' }}>
                          {formatMoney(b.totalAmount)}
                        </td>
                        <td style={{ padding: '14px 16px' }}>
                          {isPaid ? (
                            <span style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '5px 12px', borderRadius: '12px', fontSize: '11.5px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <CheckCircle size={13} /> ĐÃ THU
                            </span>
                          ) : isPendingConfirm ? (
                            <span style={{ background: 'rgba(59, 130, 246, 0.16)', color: '#3b82f6', padding: '5px 12px', borderRadius: '12px', fontSize: '11.5px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <BellRing size={13} /> KHÁCH BÁO ĐÃ CK
                            </span>
                          ) : (
                            <span style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', padding: '5px 12px', borderRadius: '12px', fontSize: '11.5px', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <AlertCircle size={13} /> {isOverdue ? 'QUÁ HẠN' : 'CHƯA THU'}
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                            {b.tenantProofImageUrl && (
                              <button
                                onClick={() => setZoomImageUrl(b.tenantProofImageUrl)}
                                className="btn btn-outline"
                                style={{ padding: '6px 10px', fontSize: '12px', color: '#3b82f6', borderColor: 'rgba(59, 130, 246, 0.4)' }}
                                title="Xem ảnh chứng từ khách gửi"
                              >
                                <ImageIcon size={14} />
                              </button>
                            )}

                            {isPaid ? (
                              <button
                                onClick={() => handleUpdateStatus(b.id, 'UNPAID')}
                                className="btn btn-outline"
                                style={{ padding: '5px 10px', fontSize: '12px' }}
                              >
                                Đổi: Chưa thu
                              </button>
                            ) : (
                              <>
                                <button
                                  onClick={() => openEditModal(b)}
                                  className="btn btn-outline"
                                  style={{ padding: '6px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                  title="Điều chỉnh tiền hóa đơn"
                                >
                                  <Pencil size={13} /> Sửa tiền
                                </button>
                                <button
                                  onClick={() => handleUpdateStatus(b.id, 'PAID')}
                                  className="btn btn-primary"
                                  style={{ padding: '6px 14px', fontSize: '12px', fontWeight: 700, background: '#16a34a', borderColor: '#16a34a', color: '#fff' }}
                                >
                                  ✓ Xác nhận đã thu
                                </button>
                                {isPendingConfirm && (
                                  <button
                                    onClick={() => handleUpdateStatus(b.id, 'UNPAID')}
                                    className="btn btn-outline"
                                    style={{ padding: '6px 10px', fontSize: '12px', color: '#ef4444', borderColor: 'rgba(239,68,68,0.4)' }}
                                    title="Báo chưa nhận được tiền"
                                  >
                                    <RotateCcw size={13} />
                                  </button>
                                )}
                              </>
                            )}

                            <button
                              onClick={() => setPreviewModalBill(b)}
                              className="btn btn-outline"
                              style={{ padding: '6px 10px', fontSize: '12px' }}
                              title="Xem chi tiết & mã QR"
                            >
                              <QrCode size={14} />
                            </button>
                            {isPaid && (
                              <button
                                onClick={() => handlePrintInvoice(b)}
                                className="btn btn-outline"
                                style={{ padding: '6px 10px', fontSize: '12px' }}
                                title="In biên lai khổ A4"
                              >
                                <Printer size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* MODAL CHI TIẾT HÓA ĐƠN CHO CHỦ TRỌ */}
      {previewModalBill && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.78)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '16px'
        }}>
          <div style={{
            background: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: '20px',
            maxWidth: '540px', width: '100%', padding: '26px', position: 'relative',
            border: '1px solid var(--border-color)', maxHeight: '90vh', overflowY: 'auto'
          }}>
            <button
              onClick={() => setPreviewModalBill(null)}
              style={{
                position: 'absolute', top: 16, right: 16, background: 'var(--bg-primary)',
                color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '50%',
                width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>

            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <h3 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 800 }}>
                Chi Tiết Hóa Đơn #HDN-{previewModalBill.id}
              </h3>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                Kỳ cước: Tháng {previewModalBill.monthYear} · Phòng #{previewModalBill.roomId}
              </p>
            </div>

            {previewModalBill.tenantProofImageUrl && (
              <div style={{ marginBottom: 18, padding: 12, borderRadius: 12, background: 'rgba(59, 130, 246, 0.08)', border: '1px solid rgba(59, 130, 246, 0.3)', textAlign: 'center' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#3b82f6', marginBottom: 8 }}>
                  📷 Ảnh chứng từ chuyển khoản do khách thuê đính kèm:
                </div>
                <img
                  src={previewModalBill.tenantProofImageUrl}
                  alt="Proof"
                  onClick={() => setZoomImageUrl(previewModalBill.tenantProofImageUrl)}
                  style={{ maxHeight: 180, maxWidth: '100%', borderRadius: 10, cursor: 'zoom-in', border: '1px solid var(--border-color)' }}
                />
                {previewModalBill.tenantConfirmNote && (
                  <div style={{ fontSize: 12.5, marginTop: 6, color: 'var(--text-primary)' }}>
                    Lời nhắn: <strong>{previewModalBill.tenantConfirmNote}</strong>
                  </div>
                )}
              </div>
            )}

            {previewModalBill.qrImageUrl && (
              <div style={{ textAlign: 'center', marginBottom: 18 }}>
                <div
                  className="qr-safe-white"
                  onClick={() => setZoomImageUrl(previewModalBill.qrImageUrl)}
                  style={{ padding: '12px', borderRadius: '14px', display: 'inline-block', cursor: 'zoom-in' }}
                >
                  <img
                    src={previewModalBill.qrImageUrl}
                    alt="QR"
                    style={{ width: 210, height: 210, objectFit: 'contain', display: 'block' }}
                  />
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    <ZoomIn size={12} /> Bấm để phóng to
                  </div>
                </div>
              </div>
            )}

            <div style={{ background: 'var(--bg-primary)', padding: '14px 16px', borderRadius: '12px', border: '1px solid var(--border-color)', marginBottom: 16, fontSize: '13px', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Tiền phòng:</span><strong>{formatMoney(previewModalBill.roomAmount)}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Tiền điện:</span><strong>{formatMoney(previewModalBill.electricityAmount)}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Tiền nước:</span><strong>{formatMoney(previewModalBill.waterAmount)}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Tiền rác:</span><strong>{Number(previewModalBill.garbageAmount) > 0 ? formatMoney(previewModalBill.garbageAmount) : 'Miễn phí'}</strong></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>Tiền Wifi:</span><strong>{Number(previewModalBill.wifiAmount) > 0 ? formatMoney(previewModalBill.wifiAmount) : 'Miễn phí'}</strong></div>
              {Number(previewModalBill.otherAmount) > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span style={{ color: 'var(--text-secondary)' }}>{previewModalBill.otherDescription || 'Phụ phí'}:</span><strong>{formatMoney(previewModalBill.otherAmount)}</strong></div>
              )}
              <div style={{ height: 1, background: 'var(--border-color)', margin: '6px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontWeight: 700 }}>TỔNG CỘNG:</span>
                <span style={{ fontSize: '17px', fontWeight: 900, color: '#3b82f6' }}>{formatMoney(previewModalBill.totalAmount)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              {previewModalBill.status === 'PAID' && (
                <button onClick={() => handlePrintInvoice(previewModalBill)} className="btn btn-outline" style={{ padding: '8px 14px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Printer size={15} /> In biên lai A4
                </button>
              )}
              {previewModalBill.status === 'PAID' ? (
                <button onClick={() => handleUpdateStatus(previewModalBill.id, 'UNPAID')} className="btn btn-outline" style={{ padding: '8px 16px', fontSize: '13px' }}>
                  Đổi: Chưa thu
                </button>
              ) : (
                <button onClick={() => handleUpdateStatus(previewModalBill.id, 'PAID')} className="btn btn-primary" style={{ padding: '8px 18px', fontSize: '13px', fontWeight: 700, background: '#16a34a', borderColor: '#16a34a', color: '#fff' }}>
                  ✓ Xác nhận đã thu
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐIỀU CHỈNH TIỀN HÓA ĐƠN CHƯA THANH TOÁN */}
      {editingBill && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.78)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 10000, padding: '16px'
        }}>
          <form
            onSubmit={handleSaveEditBill}
            style={{
              background: 'var(--bg-card)', color: 'var(--text-primary)', borderRadius: '20px',
              maxWidth: '500px', width: '100%', padding: '24px', position: 'relative',
              border: '1px solid var(--border-color)', maxHeight: '90vh', overflowY: 'auto'
            }}
          >
            <button
              type="button"
              onClick={() => setEditingBill(null)}
              style={{
                position: 'absolute', top: 16, right: 16, background: 'var(--bg-primary)',
                color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '50%',
                width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
              }}
            >
              <X size={16} />
            </button>
            <h3 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 800 }}>
              Điều Chỉnh Tiền Hóa Đơn #HDN-{editingBill.id}
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
              Kỳ tháng {editingBill.monthYear} · Tự động tính lại tổng cộng và cập nhật VietQR động
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: 14 }}>
              {[
                { key: 'roomAmount', label: 'Tiền thuê phòng (VNĐ)' },
                { key: 'electricityAmount', label: 'Tiền điện (VNĐ)' },
                { key: 'waterAmount', label: 'Tiền nước (VNĐ)' },
                { key: 'garbageAmount', label: 'Tiền rác (VNĐ)' },
                { key: 'wifiAmount', label: 'Tiền Wifi (VNĐ)' },
                { key: 'otherAmount', label: 'Phụ phí khác (VNĐ)' },
              ].map(field => (
                <div key={field.key}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: 'var(--text-secondary)' }}>
                    {field.label}
                  </label>
                  <input
                    type="number" min="0" step="1000"
                    value={editForm[field.key] ?? 0}
                    onChange={e => setEditForm(prev => ({ ...prev, [field.key]: e.target.value }))}
                    style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5 }}
                  />
                </div>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: 'var(--text-secondary)' }}>Tên phụ phí</label>
                <input
                  type="text"
                  value={editForm.otherDescription || ''}
                  onChange={e => setEditForm(prev => ({ ...prev, otherDescription: e.target.value }))}
                  placeholder="VD: Giảm giá tháng đầu..."
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, marginBottom: 4, color: 'var(--text-secondary)' }}>Hạn nộp tiền</label>
                <input
                  type="date"
                  value={editForm.dueDate || ''}
                  onChange={e => setEditForm(prev => ({ ...prev, dueDate: e.target.value }))}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13 }}
                />
              </div>
            </div>
            <div style={{ background: 'rgba(37, 99, 235, 0.08)', padding: '10px 14px', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <span style={{ fontWeight: 700, fontSize: 13 }}>Tổng tiền sau điều chỉnh:</span>
              <strong style={{ fontSize: 17, color: '#2563eb' }}>
                {formatMoney(['roomAmount', 'electricityAmount', 'waterAmount', 'garbageAmount', 'wifiAmount', 'otherAmount'].reduce((s, k) => s + (Number(editForm[k]) || 0), 0))}
              </strong>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => setEditingBill(null)} className="btn btn-outline" style={{ padding: '8px 16px' }}>
                Hủy
              </button>
              <button type="submit" disabled={savingEdit} className="btn btn-primary" style={{ padding: '8px 18px', fontWeight: 700 }}>
                {savingEdit ? 'Đang lưu...' : 'Lưu điều chỉnh'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FULLSCREEN IMAGE ZOOM LIGHTBOX */}
      {zoomImageUrl && (
        <div
          onClick={() => setZoomImageUrl(null)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.9)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 10050, padding: 24, cursor: 'zoom-out'
          }}
        >
          <div className="qr-safe-white" style={{ padding: 20, borderRadius: 20, maxWidth: '92vw', maxHeight: '92vh', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <img src={zoomImageUrl} alt="Zoom" style={{ maxWidth: '80vw', maxHeight: '75vh', objectFit: 'contain', display: 'block', margin: '0 auto' }} />
            <button onClick={() => setZoomImageUrl(null)} className="btn btn-primary" style={{ marginTop: 14, padding: '8px 24px' }}>
              Đóng ảnh
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LandlordBills;
