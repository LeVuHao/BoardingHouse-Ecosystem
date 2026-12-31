import React, { useState, useEffect, useMemo, useRef } from 'react';
import { billingApi, contractApi } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { VIETNAM_BANKS, formatMoney, numberToWordsVN, generateVietQrUrl } from '../utils/billingUtils';
import toast from 'react-hot-toast';
import {
  Receipt, Home, CalendarClock, CreditCard, Check,
  Sparkles, CheckCircle2, ArrowLeft, Loader2, Eye,
  Upload, X, Phone, Mail, MessageCircle, Globe, ZoomIn
} from 'lucide-react';

const SEPAY_DEFAULT = {
  bankCode: 'BIDV',
  bankAccount: '8890014407',
  accountHolder: 'LE VU HAO',
};

const LandlordCreateBill = ({
  embedded = false,
  defaultContractId = null,
  onCreated = null,
  onCancel = null
}) => {
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const [contracts, setContracts] = useState([]);
  const [loadingContracts, setLoadingContracts] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [zoomQrPreview, setZoomQrPreview] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const nextWeekStr = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const currentMonthStr = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  const savedBankInfo = (() => {
    try {
      const saved = localStorage.getItem('roomily_landlord_bank_info');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null;
  })();

  const [contractId, setContractId] = useState(defaultContractId || '');
  const [monthYear, setMonthYear] = useState(currentMonthStr);
  const [issueDate, setIssueDate] = useState(todayStr);
  const [dueDate, setDueDate] = useState(nextWeekStr);

  // Fee Toggles
  const [applyRoom, setApplyRoom] = useState(true);
  const [roomAmount, setRoomAmount] = useState('');

  const [applyElec, setApplyElec] = useState(false);
  const [elecAmount, setElecAmount] = useState('');
  const [elecCalc, setElecCalc] = useState({ oldIndex: '', newIndex: '', unitPrice: 3500 });
  const [showElecCalc, setShowElecCalc] = useState(false);

  const [applyWater, setApplyWater] = useState(false);
  const [waterAmount, setWaterAmount] = useState('');
  const [waterCalc, setWaterCalc] = useState({ oldIndex: '', newIndex: '', unitPrice: 25000 });
  const [showWaterCalc, setShowWaterCalc] = useState(false);

  const [applyGarbage, setApplyGarbage] = useState(false);
  const [garbageAmount, setGarbageAmount] = useState('');

  const [applyWifi, setApplyWifi] = useState(false);
  const [wifiAmount, setWifiAmount] = useState('');

  const [applyOther, setApplyOther] = useState(false);
  const [otherAmount, setOtherAmount] = useState('');
  const [otherDescription, setOtherDescription] = useState('');

  // Payment Mode: 'PERSONAL_QR' (Chủ trọ tự tải QR/nhập STK cá nhân) | 'SEPAY_AUTO' (SePay Webhook tự gạch nợ)
  const [paymentMode, setPaymentMode] = useState(savedBankInfo?.paymentMode || 'PERSONAL_QR');
  const [customQrImage, setCustomQrImage] = useState(savedBankInfo?.customQrImage || null);
  const [qrFileName, setQrFileName] = useState('');

  // Personal Bank Info (NO fake system fallback)
  const [bankName, setBankName] = useState(savedBankInfo?.bankName || 'MB');
  const [bankAccount, setBankAccount] = useState(savedBankInfo?.bankAccount || '');
  const [bankOwner, setBankOwner] = useState(
    savedBankInfo?.bankOwner || (user?.fullName ? user.fullName.toUpperCase() : '')
  );

  // Contact Info attached to bill (Zalo / Facebook / Gmail)
  const [landlordZalo, setLandlordZalo] = useState(
    savedBankInfo?.landlordZalo || user?.phoneNumber || ''
  );
  const [landlordFacebook, setLandlordFacebook] = useState(
    savedBankInfo?.landlordFacebook || ''
  );
  const [landlordEmail, setLandlordEmail] = useState(
    savedBankInfo?.landlordEmail || user?.email || ''
  );

  const [note, setNote] = useState('');
  const [saveBankDefault, setSaveBankDefault] = useState(true);

  useEffect(() => {
    const fetchContracts = async () => {
      try {
        setLoadingContracts(true);
        const res = await contractApi.getLandlordContracts();
        const active = (res.data || []).filter((c) => c.status === 'ACTIVE');
        setContracts(active);

        if (defaultContractId) {
          const found = active.find((c) => String(c.id) === String(defaultContractId));
          if (found) {
            setContractId(found.id);
            setRoomAmount(found.rentalPrice || '');
            setNote(`BILL MP${found.roomId} T${currentMonthStr.replace('-', '')}`);
          }
        }
      } catch (err) {
        console.error('Lỗi tải danh sách hợp đồng:', err);
        toast.error('Không thể tải danh sách hợp đồng đang hiệu lực');
      } finally {
        setLoadingContracts(false);
      }
    };
    fetchContracts();
  }, [defaultContractId]);

  const selectedContract = useMemo(
    () => contracts.find((c) => String(c.id) === String(contractId)),
    [contracts, contractId]
  );

  const handleSelectContract = (e) => {
    const val = e.target.value;
    setContractId(val);
    const c = contracts.find((x) => String(x.id) === String(val));
    if (c) {
      setRoomAmount(c.rentalPrice || '');
      setApplyRoom(true);
      const roomCode = c.roomNumber || `P${c.roomId}`;
      setNote(`BILL ${roomCode.replace(/\s+/g, '')} T${monthYear.replace('-', '')}`);
    } else {
      setRoomAmount('');
    }
  };

  const handleQrFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn file hình ảnh (PNG, JPG, JPEG, WebP)');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Kích thước ảnh tối đa là 8MB');
      return;
    }
    setQrFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCustomQrImage(reader.result);
      setPaymentMode('PERSONAL_QR');
      toast.success('✓ Đã tải ảnh mã QR cá nhân thành công!');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveCustomQr = () => {
    setCustomQrImage(null);
    setQrFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  useEffect(() => {
    if (showElecCalc) {
      const oldIdx = Number(elecCalc.oldIndex) || 0;
      const newIdx = Number(elecCalc.newIndex) || 0;
      const price = Number(elecCalc.unitPrice) || 0;
      if (newIdx >= oldIdx && price > 0) setElecAmount((newIdx - oldIdx) * price);
    }
  }, [elecCalc, showElecCalc]);

  useEffect(() => {
    if (showWaterCalc) {
      const oldIdx = Number(waterCalc.oldIndex) || 0;
      const newIdx = Number(waterCalc.newIndex) || 0;
      const price = Number(waterCalc.unitPrice) || 0;
      if (newIdx >= oldIdx && price > 0) setWaterAmount((newIdx - oldIdx) * price);
    }
  }, [waterCalc, showWaterCalc]);

  const totalAmount = useMemo(() => {
    let sum = 0;
    if (applyRoom) sum += Number(roomAmount) || 0;
    if (applyElec) sum += Number(elecAmount) || 0;
    if (applyWater) sum += Number(waterAmount) || 0;
    if (applyGarbage) sum += Number(garbageAmount) || 0;
    if (applyWifi) sum += Number(wifiAmount) || 0;
    if (applyOther) sum += Number(otherAmount) || 0;
    return sum;
  }, [applyRoom, roomAmount, applyElec, elecAmount, applyWater, waterAmount, applyGarbage, garbageAmount, applyWifi, wifiAmount, applyOther, otherAmount]);

  const qrPreviewUrl = useMemo(() => {
    if (paymentMode === 'SEPAY_AUTO') {
      return generateVietQrUrl({
        bankCode: SEPAY_DEFAULT.bankCode,
        bankAccount: SEPAY_DEFAULT.bankAccount,
        amount: totalAmount,
        addInfo: `BILL${selectedContract?.roomId || ''}`,
        accountName: SEPAY_DEFAULT.accountHolder,
      });
    }
    if (customQrImage) return customQrImage;
    if (bankName && bankAccount) {
      return generateVietQrUrl({
        bankCode: bankName,
        bankAccount,
        amount: totalAmount,
        addInfo: note || `BILL${selectedContract?.roomId || ''}`,
        accountName: bankOwner,
      });
    }
    return null;
  }, [paymentMode, customQrImage, bankName, bankAccount, totalAmount, note, bankOwner, selectedContract]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!contractId) return toast.error('Vui lòng chọn phòng / hợp đồng cần lập hóa đơn');
    if (!monthYear) return toast.error('Vui lòng chọn kỳ thanh toán (tháng/năm)');
    if (!dueDate) return toast.error('Vui lòng chọn hạn thanh toán');
    if (totalAmount <= 0) return toast.error('Tổng tiền hóa đơn phải lớn hơn 0 đ');

    if (paymentMode === 'PERSONAL_QR' && !customQrImage && (!bankAccount || !bankOwner)) {
      toast.error('Vui lòng tải ảnh QR cá nhân hoặc nhập đủ Số tài khoản & Tên chủ tài khoản');
      return;
    }

    setSubmitting(true);
    try {
      if (saveBankDefault) {
        localStorage.setItem('roomily_landlord_bank_info', JSON.stringify({
          paymentMode,
          bankName,
          bankAccount,
          bankOwner,
          customQrImage: paymentMode === 'PERSONAL_QR' ? customQrImage : null,
          landlordZalo,
          landlordFacebook,
          landlordEmail,
        }));
      }

      const payload = {
        contractId: Number(contractId),
        roomId: Number(selectedContract?.roomId || 0),
        tenantId: Number(selectedContract?.tenantId || 0),
        monthYear,
        issueDate: issueDate || todayStr,
        dueDate,
        paymentMode,
        roomAmount: applyRoom ? (Number(roomAmount) || 0) : 0,
        electricityAmount: applyElec ? (Number(elecAmount) || 0) : 0,
        waterAmount: applyWater ? (Number(waterAmount) || 0) : 0,
        garbageAmount: applyGarbage ? (Number(garbageAmount) || 0) : 0,
        wifiAmount: applyWifi ? (Number(wifiAmount) || 0) : 0,
        otherAmount: applyOther ? (Number(otherAmount) || 0) : 0,
        otherDescription: applyOther ? (otherDescription || 'Phụ phí khác') : null,
        bankName: paymentMode === 'SEPAY_AUTO' ? SEPAY_DEFAULT.bankCode : (bankName || null),
        bankAccount: paymentMode === 'SEPAY_AUTO' ? SEPAY_DEFAULT.bankAccount : (bankAccount || null),
        bankOwner: paymentMode === 'SEPAY_AUTO' ? SEPAY_DEFAULT.accountHolder : (bankOwner ? bankOwner.toUpperCase() : null),
        qrImageUrl: paymentMode === 'PERSONAL_QR' && customQrImage ? customQrImage : null,
        landlordZalo: landlordZalo || null,
        landlordFacebook: landlordFacebook || null,
        landlordEmail: landlordEmail || null,
        note: note || `BILL MP${selectedContract?.roomId || ''} T${monthYear}`,
      };

      await billingApi.createBill(payload);
      toast.success('🎉 Đã lập và gửi hóa đơn thành công! Người thuê đã nhận được thông báo.');
      if (onCreated) onCreated();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.message || 'Lỗi khi tạo hóa đơn');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 1140, margin: '0 auto', padding: embedded ? '0' : '24px 16px' }}>
      {/* Header Bar */}
      <div style={{
        background: 'var(--bg-card)',
        borderRadius: '16px',
        padding: '20px 24px',
        border: '1px solid var(--border-color)',
        boxShadow: 'var(--shadow-card)',
        marginBottom: '24px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{
            width: 46, height: 46, borderRadius: '12px',
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff'
          }}>
            <Receipt size={24} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: 'var(--text-primary)' }}>
              Lập Hóa Đơn Tiền Trọ & Thông Tin Thanh Toán
            </h2>
            <p style={{ margin: '3px 0 0 0', color: 'var(--text-secondary)', fontSize: '13px' }}>
              Tick chọn các khoản phí linh hoạt, đính kèm ảnh QR ngân hàng & thông tin liên hệ (Zalo, Facebook, Gmail) cho khách thuê.
            </p>
          </div>
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-outline"
            style={{ padding: '8px 16px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <ArrowLeft size={15} /> Quay lại danh sách
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.45fr) minmax(0, 1fr)',
          gap: '24px',
          alignItems: 'flex-start'
        }} className="bill-create-grid">
          {/* LEFT COLUMN */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* CARD 1: CONTRACT & DATES */}
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: '16px',
              padding: '24px',
              border: '1px solid var(--border-color)',
              boxShadow: 'var(--shadow-card)'
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: 800, margin: '0 0 16px 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Home size={18} color="#2563eb" /> 1. Chọn Phòng Trọ & Thời Hạn Hóa Đơn
              </h3>

              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontWeight: 700, fontSize: 13, marginBottom: 6, color: 'var(--text-primary)' }}>
                  Phòng trọ / Hợp đồng đang thuê <span style={{ color: '#ef4444' }}>*</span>
                </label>
                {loadingContracts ? (
                  <div style={{ padding: '10px', fontSize: 13, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Loader2 size={15} className="animate-spin" /> Đang tải danh sách phòng...
                  </div>
                ) : (
                  <select
                    value={contractId}
                    onChange={handleSelectContract}
                    required
                    style={{
                      width: '100%', padding: '10px 14px', borderRadius: 10,
                      border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
                      color: 'var(--text-primary)', fontSize: 13.5, outline: 'none'
                    }}
                  >
                    <option value="">-- Chọn phòng trọ cần gửi hóa đơn --</option>
                    {contracts.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.propertyTitle ? `${c.propertyTitle} - ` : ''}Phòng: {c.roomNumber || `P${c.roomId}`} (HĐ #{c.id}) · {c.tenantName || `Khách #${c.tenantId}`}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {selectedContract && (
                <div style={{
                  background: 'rgba(37, 99, 235, 0.08)',
                  border: '1px solid rgba(37, 99, 235, 0.25)',
                  borderRadius: 12,
                  padding: '12px 16px',
                  marginBottom: 16,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '8px',
                  fontSize: '12.5px'
                }}>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Khu trọ: </span>
                    <strong style={{ color: 'var(--text-primary)' }}>{selectedContract.propertyTitle || 'Nhà trọ Roomily'}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Phòng: </span>
                    <strong style={{ color: '#3b82f6' }}>{selectedContract.roomNumber || `Phòng ${selectedContract.roomId}`}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Khách thuê: </span>
                    <strong style={{ color: 'var(--text-primary)' }}>{selectedContract.tenantName || `Khách #${selectedContract.tenantId}`}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-secondary)' }}>Giá thuê HĐ: </span>
                    <strong style={{ color: '#10b981' }}>{formatMoney(selectedContract.rentalPrice)}</strong>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginLeft: 4 }}>
                      (có thể điều chỉnh bên dưới)
                    </span>
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '14px' }}>
                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--text-primary)' }}>
                    Kỳ thu tiền (Tháng/Năm) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="month"
                    value={monthYear}
                    onChange={(e) => {
                      setMonthYear(e.target.value);
                      if (selectedContract) {
                        const roomCode = selectedContract.roomNumber || `P${selectedContract.roomId}`;
                        setNote(`BILL ${roomCode.replace(/\s+/g, '')} T${e.target.value.replace('-', '')}`);
                      }
                    }}
                    required
                    style={{
                      width: '100%', padding: '9px 12px', borderRadius: 8,
                      border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
                      color: 'var(--text-primary)', fontSize: 13, outline: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--text-primary)' }}>
                    Ngày xuất hóa đơn
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    required
                    style={{
                      width: '100%', padding: '9px 12px', borderRadius: 8,
                      border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
                      color: 'var(--text-primary)', fontSize: 13, outline: 'none'
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--text-primary)' }}>
                    Hạn nộp tiền <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    required
                    style={{
                      width: '100%', padding: '9px 12px', borderRadius: 8,
                      border: '1px solid var(--border-color)', background: 'var(--bg-primary)',
                      color: 'var(--text-primary)', fontSize: 13, outline: 'none'
                    }}
                  />
                </div>
              </div>
            </div>

            {/* CARD 2: ITEMIZED FEES */}
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: '16px',
              padding: '24px',
              border: '1px solid var(--border-color)',
              boxShadow: 'var(--shadow-card)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ fontSize: '15px', fontWeight: 800, margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Receipt size={18} color="#16a34a" /> 2. Danh Mục Các Khoản Phí (Tick Chọn Để Thu)
                </h3>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Không tick = Không thu / Miễn phí
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {/* 1. TIỀN PHÒNG */}
                <div style={{
                  padding: '12px 16px', borderRadius: 12,
                  background: applyRoom ? 'rgba(37, 99, 235, 0.06)' : 'var(--bg-primary)',
                  border: applyRoom ? '1.5px solid #2563eb' : '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                      <input type="checkbox" checked={applyRoom} onChange={(e) => setApplyRoom(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#2563eb' }} />
                      <span>🏠 Tiền thuê phòng trọ</span>
                      {selectedContract && applyRoom && Number(roomAmount || 0) !== Number(selectedContract.rentalPrice || 0) && (
                        <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 10, background: 'rgba(245, 158, 11, 0.16)', color: '#d97706', fontWeight: 700 }}>
                          Đã điều chỉnh so với HĐ
                        </span>
                      )}
                    </label>
                    {applyRoom && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        {selectedContract && (
                          <>
                            <button
                              type="button"
                              onClick={() => setRoomAmount(selectedContract.rentalPrice || '')}
                              style={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: '#2563eb', fontWeight: 700, cursor: 'pointer' }}
                              title="Khôi phục đúng giá hợp đồng"
                            >
                              Theo HĐ
                            </button>
                            <button
                              type="button"
                              onClick={() => setRoomAmount(Math.max(0, (Number(roomAmount) || 0) - 500000))}
                              style={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer' }}
                              title="Giảm 500.000 đ"
                            >
                              -500k
                            </button>
                            <button
                              type="button"
                              onClick={() => setRoomAmount((Number(roomAmount) || 0) + 500000)}
                              style={{ fontSize: 11, padding: '4px 8px', borderRadius: 6, background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer' }}
                              title="Tăng 500.000 đ"
                            >
                              +500k
                            </button>
                          </>
                        )}
                        <input
                          type="number" min="0" step="10000" placeholder="Nhập số tiền..."
                          value={roomAmount} onChange={(e) => setRoomAmount(e.target.value)}
                          style={{ width: 155, padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5, outline: 'none' }}
                        />
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>VNĐ</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. TIỀN ĐIỆN */}
                <div style={{
                  padding: '12px 16px', borderRadius: 12,
                  background: applyElec ? 'rgba(234, 179, 8, 0.08)' : 'var(--bg-primary)',
                  border: applyElec ? '1.5px solid #eab308' : '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                      <input type="checkbox" checked={applyElec} onChange={(e) => setApplyElec(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#eab308' }} />
                      <span style={{ color: '#f59e0b' }}>⚡ Tiền điện sinh hoạt</span>
                    </label>
                    {applyElec && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button" onClick={() => setShowElecCalc(!showElecCalc)}
                          style={{ fontSize: 11.5, padding: '4px 8px', borderRadius: 6, background: showElecCalc ? '#d97706' : 'var(--bg-card)', color: showElecCalc ? '#fff' : 'var(--text-secondary)', border: '1px solid var(--border-color)', cursor: 'pointer' }}
                        >
                          {showElecCalc ? 'Ẩn tính chỉ số' : '🧮 Tính kWh'}
                        </button>
                        <input
                          type="number" min="0" step="1000" placeholder="Số tiền điện..."
                          value={elecAmount} onChange={(e) => setElecAmount(e.target.value)}
                          style={{ width: 160, padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5, outline: 'none' }}
                        />
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>VNĐ</span>
                      </div>
                    )}
                  </div>
                  {applyElec && showElecCalc && (
                    <div style={{ marginTop: 10, padding: '10px 12px', background: 'var(--bg-card)', borderRadius: 8, border: '1px dashed var(--border-color)', display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 10, fontSize: 12 }}>
                      <div>
                        <span style={{ color: 'var(--text-secondary)' }}>Chỉ số cũ:</span>
                        <input type="number" placeholder="VD: 1250" value={elecCalc.oldIndex} onChange={(e) => setElecCalc({ ...elecCalc, oldIndex: e.target.value })} style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', marginTop: 3 }} />
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-secondary)' }}>Chỉ số mới:</span>
                        <input type="number" placeholder="VD: 1320" value={elecCalc.newIndex} onChange={(e) => setElecCalc({ ...elecCalc, newIndex: e.target.value })} style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', marginTop: 3 }} />
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-secondary)' }}>Đơn giá (đ/kWh):</span>
                        <input type="number" value={elecCalc.unitPrice} onChange={(e) => setElecCalc({ ...elecCalc, unitPrice: e.target.value })} style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', marginTop: 3 }} />
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. TIỀN NƯỚC */}
                <div style={{
                  padding: '12px 16px', borderRadius: 12,
                  background: applyWater ? 'rgba(6, 182, 212, 0.08)' : 'var(--bg-primary)',
                  border: applyWater ? '1.5px solid #06b6d4' : '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                      <input type="checkbox" checked={applyWater} onChange={(e) => setApplyWater(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#06b6d4' }} />
                      <span style={{ color: '#06b6d4' }}>💧 Tiền nước sinh hoạt</span>
                    </label>
                    {applyWater && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button" onClick={() => setShowWaterCalc(!showWaterCalc)}
                          style={{ fontSize: 11.5, padding: '4px 8px', borderRadius: 6, background: showWaterCalc ? '#0891b2' : 'var(--bg-card)', color: showWaterCalc ? '#fff' : 'var(--text-secondary)', border: '1px solid var(--border-color)', cursor: 'pointer' }}
                        >
                          {showWaterCalc ? 'Ẩn tính khối' : '🧮 Tính m³'}
                        </button>
                        <input
                          type="number" min="0" step="1000" placeholder="Số tiền nước..."
                          value={waterAmount} onChange={(e) => setWaterAmount(e.target.value)}
                          style={{ width: 160, padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5, outline: 'none' }}
                        />
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>VNĐ</span>
                      </div>
                    )}
                  </div>
                  {applyWater && showWaterCalc && (
                    <div style={{ marginTop: 10, padding: '10px 12px', background: 'var(--bg-card)', borderRadius: 8, border: '1px dashed var(--border-color)', display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 10, fontSize: 12 }}>
                      <div>
                        <span style={{ color: 'var(--text-secondary)' }}>Số khối cũ:</span>
                        <input type="number" placeholder="VD: 54" value={waterCalc.oldIndex} onChange={(e) => setWaterCalc({ ...waterCalc, oldIndex: e.target.value })} style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', marginTop: 3 }} />
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-secondary)' }}>Số khối mới:</span>
                        <input type="number" placeholder="VD: 58" value={waterCalc.newIndex} onChange={(e) => setWaterCalc({ ...waterCalc, newIndex: e.target.value })} style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', marginTop: 3 }} />
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-secondary)' }}>Đơn giá (đ/m³):</span>
                        <input type="number" value={waterCalc.unitPrice} onChange={(e) => setWaterCalc({ ...waterCalc, unitPrice: e.target.value })} style={{ width: '100%', padding: '5px 8px', borderRadius: 6, border: '1px solid var(--border-color)', marginTop: 3 }} />
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. TIỀN RÁC */}
                <div style={{
                  padding: '12px 16px', borderRadius: 12,
                  background: applyGarbage ? 'rgba(16, 185, 129, 0.08)' : 'var(--bg-primary)',
                  border: applyGarbage ? '1.5px solid #10b981' : '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                      <input type="checkbox" checked={applyGarbage} onChange={(e) => setApplyGarbage(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#10b981' }} />
                      <span style={{ color: '#10b981' }}>🗑️ Tiền rác & vệ sinh</span>
                    </label>
                    {applyGarbage ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {[30000, 50000].map(val => (
                          <button key={val} type="button" onClick={() => setGarbageAmount(val)} style={{ fontSize: 11, padding: '3px 7px', borderRadius: 6, background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer' }}>{val / 1000}k</button>
                        ))}
                        <input type="number" min="0" step="1000" placeholder="Tiền rác..." value={garbageAmount} onChange={(e) => setGarbageAmount(e.target.value)} style={{ width: 150, padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5, outline: 'none' }} />
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>VNĐ</span>
                      </div>
                    ) : (
                      <span style={{ fontSize: 12, color: '#10b981', fontWeight: 600 }}>Miễn phí rác</span>
                    )}
                  </div>
                </div>

                {/* 5. TIỀN WIFI */}
                <div style={{
                  padding: '12px 16px', borderRadius: 12,
                  background: applyWifi ? 'rgba(99, 102, 241, 0.08)' : 'var(--bg-primary)',
                  border: applyWifi ? '1.5px solid #6366f1' : '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                      <input type="checkbox" checked={applyWifi} onChange={(e) => setApplyWifi(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#6366f1' }} />
                      <span style={{ color: '#6366f1' }}>📶 Tiền mạng Wifi Internet</span>
                    </label>
                    {applyWifi ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {[50000, 80000, 100000].map(val => (
                          <button key={val} type="button" onClick={() => setWifiAmount(val)} style={{ fontSize: 11, padding: '3px 7px', borderRadius: 6, background: 'var(--bg-card)', border: '1px solid var(--border-color)', color: 'var(--text-secondary)', cursor: 'pointer' }}>{val / 1000}k</button>
                        ))}
                        <input type="number" min="0" step="1000" placeholder="Tiền Wifi..." value={wifiAmount} onChange={(e) => setWifiAmount(e.target.value)} style={{ width: 150, padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5, outline: 'none' }} />
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>VNĐ</span>
                      </div>
                    ) : (
                      <span style={{ fontSize: 12, color: '#6366f1', fontWeight: 600 }}>Miễn phí Wifi</span>
                    )}
                  </div>
                </div>

                {/* 6. PHỤ PHÍ KHÁC */}
                <div style={{
                  padding: '12px 16px', borderRadius: 12,
                  background: applyOther ? 'rgba(168, 85, 247, 0.08)' : 'var(--bg-primary)',
                  border: applyOther ? '1.5px solid #a855f7' : '1px solid var(--border-color)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
                      <input type="checkbox" checked={applyOther} onChange={(e) => setApplyOther(e.target.checked)} style={{ width: 18, height: 18, accentColor: '#a855f7' }} />
                      <span style={{ color: '#a855f7' }}>➕ Phụ phí khác (Gửi xe, giặt...)</span>
                    </label>
                    {applyOther && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <input type="text" placeholder="Tên phụ phí..." value={otherDescription} onChange={(e) => setOtherDescription(e.target.value)} style={{ width: 160, padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontSize: 12.5, outline: 'none' }} />
                        <input type="number" min="0" step="1000" placeholder="Số tiền..." value={otherAmount} onChange={(e) => setOtherAmount(e.target.value)} style={{ width: 130, padding: '7px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-primary)', fontWeight: 700, fontSize: 13.5, outline: 'none' }} />
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>VNĐ</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 3: PAYMENT METHOD + QR UPLOAD + BANK INFO */}
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: '16px',
              padding: '24px',
              border: '1px solid var(--border-color)',
              boxShadow: 'var(--shadow-card)'
            }}>
              <h3 style={{ fontSize: '15px', fontWeight: 800, margin: '0 0 8px 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CreditCard size={18} color="#2563eb" /> 3. Hình Thức Nhận Tiền & Mã QR Thanh Toán
              </h3>
              <p style={{ margin: '0 0 14px 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Chọn nhận tiền qua <strong>QR & Tài khoản cá nhân của bạn</strong> (người thuê gửi yêu cầu xác nhận) hoặc qua <strong>SePay tự động gạch nợ</strong>.
              </p>

              {/* 2 Modes */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '18px' }}>
                <button
                  type="button"
                  onClick={() => setPaymentMode('PERSONAL_QR')}
                  style={{
                    padding: '12px 14px', borderRadius: 12, border: '1.5px solid',
                    borderColor: paymentMode === 'PERSONAL_QR' ? '#16a34a' : 'var(--border-color)',
                    background: paymentMode === 'PERSONAL_QR' ? 'rgba(22, 163, 74, 0.1)' : 'var(--bg-primary)',
                    color: paymentMode === 'PERSONAL_QR' ? '#16a34a' : 'var(--text-secondary)',
                    fontWeight: 700, fontSize: 13, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                  }}
                >
                  <Upload size={16} /> 1. QR Cá Nhân & TK Chủ Trọ
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMode('SEPAY_AUTO')}
                  style={{
                    padding: '12px 14px', borderRadius: 12, border: '1.5px solid',
                    borderColor: paymentMode === 'SEPAY_AUTO' ? '#2563eb' : 'var(--border-color)',
                    background: paymentMode === 'SEPAY_AUTO' ? 'rgba(37, 99, 235, 0.1)' : 'var(--bg-primary)',
                    color: paymentMode === 'SEPAY_AUTO' ? '#3b82f6' : 'var(--text-secondary)',
                    fontWeight: 700, fontSize: 13, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
                  }}
                >
                  <Sparkles size={16} /> 2. SePay VietQR Tự Động
                </button>
              </div>

              {paymentMode === 'SEPAY_AUTO' ? (
                <div style={{
                  padding: '14px 16px',
                  borderRadius: 12,
                  background: 'rgba(37, 99, 235, 0.08)',
                  border: '1px solid rgba(37, 99, 235, 0.25)',
                  fontSize: '12.5px',
                  color: 'var(--text-primary)',
                  lineHeight: 1.6,
                  marginBottom: 14
                }}>
                  <strong style={{ color: '#3b82f6' }}>⚡ Cơ chế đối soát tự động (giống Nâng cấp Chủ trọ):</strong>
                  <div>Hệ thống tự tạo mã QR thanh toán qua cổng SePay tích hợp (<strong>{SEPAY_DEFAULT.bankCode} - {SEPAY_DEFAULT.bankAccount} - {SEPAY_DEFAULT.accountHolder}</strong>) với nội dung định danh <code>BILL&lt;id&gt;</code>. Khi người thuê chuyển khoản xong, Webhook SePay tự động gạch nợ sang <strong>ĐÃ THANH TOÁN</strong>!</div>
                </div>
              ) : (
                <>
                  {/* Upload Personal QR Image */}
                  <div style={{
                    marginBottom: 16, padding: '16px', borderRadius: 12,
                    background: 'rgba(22, 163, 74, 0.06)',
                    border: '1.5px dashed #16a34a'
                  }}>
                    <input
                      type="file" ref={fileInputRef} accept="image/*"
                      onChange={handleQrFileUpload} style={{ display: 'none' }}
                    />
                    {customQrImage ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                        <div className="qr-safe-white" style={{ padding: 8, borderRadius: 10 }}>
                          <img
                            src={customQrImage} alt="Custom QR Preview"
                            style={{ width: 104, height: 104, objectFit: 'contain', display: 'block' }}
                          />
                        </div>
                        <div style={{ flex: 1, minWidth: 200 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#16a34a', fontWeight: 700, fontSize: 13.5, marginBottom: 4 }}>
                            <CheckCircle2 size={16} /> Đã tải ảnh mã QR cá nhân
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 10 }}>
                            {qrFileName || 'Ảnh mã QR cá nhân đang đính kèm hóa đơn'}
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button type="button" onClick={() => fileInputRef.current?.click()} className="btn btn-outline" style={{ padding: '6px 12px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <Upload size={13} /> Đổi ảnh khác
                            </button>
                            <button type="button" onClick={handleRemoveCustomQr} className="btn btn-outline" style={{ padding: '6px 12px', fontSize: 12, color: '#ef4444', borderColor: '#fca5a5', display: 'flex', alignItems: 'center', gap: 4 }}>
                              <X size={13} /> Xóa ảnh
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div onClick={() => fileInputRef.current?.click()} style={{ textAlign: 'center', padding: '18px 12px', cursor: 'pointer' }}>
                        <Upload size={26} color="#16a34a" style={{ margin: '0 auto 8px', display: 'block' }} />
                        <div style={{ fontWeight: 700, fontSize: 13.5, color: '#16a34a', marginBottom: 4 }}>
                          Bấm vào đây để tải ảnh mã QR ngân hàng / MoMo / ZaloPay cá nhân
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          (Hoặc nhập Số tài khoản bên dưới để hệ thống tự vẽ mã QR theo STK riêng của bạn)
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Personal Bank Info */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '14px', marginBottom: 14 }}>
                    <div>
                      <label style={{ display: 'block', fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--text-primary)' }}>
                        Ngân hàng thụ hưởng
                      </label>
                      <select
                        value={bankName} onChange={(e) => setBankName(e.target.value)}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
                      >
                        {VIETNAM_BANKS.map((b) => (
                          <option key={b.code} value={b.code}>{b.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--text-primary)' }}>
                        Số tài khoản nhận tiền {!customQrImage && <span style={{ color: '#ef4444' }}>*</span>}
                      </label>
                      <input
                        type="text" placeholder="VD: 0348108630"
                        value={bankAccount} onChange={(e) => setBankAccount(e.target.value.replace(/\s+/g, ''))}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13, fontWeight: 700, outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--text-primary)' }}>
                        Tên chủ tài khoản {!customQrImage && <span style={{ color: '#ef4444' }}>*</span>}
                      </label>
                      <input
                        type="text" placeholder="VD: LE VU HAO"
                        value={bankOwner} onChange={(e) => setBankOwner(e.target.value.toUpperCase())}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13, fontWeight: 700, outline: 'none' }}
                      />
                    </div>
                  </div>
                </>
              )}

              {/* Note */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: 'block', fontWeight: 700, fontSize: 12.5, marginBottom: 6, color: 'var(--text-primary)' }}>
                  Nội dung chuyển khoản / Ghi chú hóa đơn
                </label>
                <input
                  type="text" placeholder="VD: BILL P101 T122026"
                  value={note} onChange={(e) => setNote(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
                />
              </div>

              {/* CARD 4 INLINE: LANDLORD CONTACT INFO (ZALO, FACEBOOK, GMAIL) */}
              <div style={{
                marginTop: 18, paddingTop: 18, borderTop: '1px solid var(--border-color)'
              }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '13.5px', fontWeight: 800, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MessageCircle size={16} color="#0284c7" /> Thông Tin Liên Hệ Đính Kèm Hóa Đơn (Để Khách Nhắn Tin / Gửi Bill)
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px', marginBottom: 14 }}>
                  <div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700, fontSize: 12, marginBottom: 5, color: 'var(--text-secondary)' }}>
                      <Phone size={12} color="#0284c7" /> SĐT / Zalo Chủ trọ
                    </label>
                    <input
                      type="text" placeholder="VD: 0348108630"
                      value={landlordZalo} onChange={(e) => setLandlordZalo(e.target.value)}
                      style={{ width: '100%', padding: '8px 11px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700, fontSize: 12, marginBottom: 5, color: 'var(--text-secondary)' }}>
                      <Globe size={12} color="#2563eb" /> Link Facebook / Messenger
                    </label>
                    <input
                      type="text" placeholder="https://facebook.com/..."
                      value={landlordFacebook} onChange={(e) => setLandlordFacebook(e.target.value)}
                      style={{ width: '100%', padding: '8px 11px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontWeight: 700, fontSize: 12, marginBottom: 5, color: 'var(--text-secondary)' }}>
                      <Mail size={12} color="#dc2626" /> Gmail / Email liên hệ
                    </label>
                    <input
                      type="email" placeholder="chutro@gmail.com"
                      value={landlordEmail} onChange={(e) => setLandlordEmail(e.target.value)}
                      style={{ width: '100%', padding: '8px 11px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: 13, outline: 'none' }}
                    />
                  </div>
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input type="checkbox" checked={saveBankDefault} onChange={(e) => setSaveBankDefault(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#2563eb' }} />
                Lưu thông tin ngân hàng, mã QR & liên hệ này cho các lần lập hóa đơn sau
              </label>
            </div>
          </div>

          {/* RIGHT COLUMN: LIVE SUMMARY & CRISP QR PREVIEW */}
          <div style={{ position: 'sticky', top: 90, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{
              background: 'linear-gradient(145deg, #1e3a8a 0%, #2563eb 100%)',
              color: '#ffffff',
              borderRadius: '20px',
              padding: '24px',
              boxShadow: '0 12px 30px -8px rgba(37, 99, 235, 0.45)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, opacity: 0.9 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase' }}>TỔNG CỘNG HÓA ĐƠN</span>
                <span style={{ background: 'rgba(255,255,255,0.2)', padding: '3px 10px', borderRadius: 20, fontSize: 11.5, fontWeight: 700 }}>Tháng {monthYear}</span>
              </div>
              <div style={{ fontSize: '28px', fontWeight: 900, marginBottom: 4 }}>{formatMoney(totalAmount)}</div>
              <div style={{ fontSize: '12.5px', fontStyle: 'italic', opacity: 0.9, marginBottom: 16, minHeight: 18 }}>
                {numberToWordsVN(totalAmount)}
              </div>
              <div style={{ height: 1, background: 'rgba(255,255,255,0.2)', margin: '12px 0' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tiền phòng:</span><strong>{applyRoom ? formatMoney(roomAmount) : 'Không thu'}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tiền điện:</span><strong>{applyElec ? formatMoney(elecAmount) : 'Không thu'}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tiền nước:</span><strong>{applyWater ? formatMoney(waterAmount) : 'Không thu'}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tiền rác:</span><strong>{applyGarbage ? formatMoney(garbageAmount) : 'Miễn phí'}</strong></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Tiền Wifi:</span><strong>{applyWifi ? formatMoney(wifiAmount) : 'Miễn phí'}</strong></div>
                {applyOther && <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{otherDescription || 'Phụ phí'}:</span><strong>{formatMoney(otherAmount)}</strong></div>}
              </div>
              <div style={{ height: 1, background: 'rgba(255,255,255,0.2)', margin: '12px 0' }} />
              <div style={{ fontSize: 12, opacity: 0.9, display: 'flex', alignItems: 'center', gap: 6 }}>
                <CalendarClock size={14} /> Hạn nộp: {dueDate ? new Date(dueDate).toLocaleDateString('vi-VN') : '—'}
              </div>
            </div>

            {/* LIVE CRISP QR PREVIEW CARD */}
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: '16px',
              padding: '20px',
              border: '1px solid var(--border-color)',
              boxShadow: 'var(--shadow-card)',
              textAlign: 'center'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 8 }}>
                <Eye size={15} color="#3b82f6" /> Xem Trước Mã QR Hiển Thị Cho Khách
              </div>

              <div style={{
                display: 'inline-block', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 12,
                background: paymentMode === 'SEPAY_AUTO' ? 'rgba(37, 99, 235, 0.14)' : 'rgba(22, 163, 74, 0.14)',
                color: paymentMode === 'SEPAY_AUTO' ? '#3b82f6' : '#16a34a',
                marginBottom: 12
              }}>
                {paymentMode === 'SEPAY_AUTO' ? '⚡ VietQR Tự Động (SePay)' : (customQrImage ? '📸 QR Cá Nhân Chủ Trọ Tải Lên' : '🏦 QR Từ STK Cá Nhân Chủ Trọ')}
              </div>

              {qrPreviewUrl ? (
                <div
                  onClick={() => setZoomQrPreview(true)}
                  className="qr-safe-white"
                  style={{
                    padding: '14px',
                    borderRadius: '14px',
                    display: 'inline-block',
                    marginBottom: 12,
                    cursor: 'zoom-in',
                    position: 'relative',
                  }}
                  title="Bấm để phóng to mã QR"
                >
                  <img
                    src={qrPreviewUrl}
                    alt="QR Code Preview"
                    style={{ width: 205, height: 205, objectFit: 'contain', display: 'block' }}
                  />
                  <div style={{ fontSize: 11, color: '#475569', marginTop: 6, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, fontWeight: 600 }}>
                    <ZoomIn size={12} /> Bấm vào ảnh để phóng to
                  </div>
                </div>
              ) : (
                <div style={{ padding: '24px 16px', background: 'var(--bg-primary)', borderRadius: 12, border: '1px dashed var(--border-color)', fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 12 }}>
                  Tải ảnh QR cá nhân hoặc nhập Số tài khoản để xem trước mã QR.
                </div>
              )}

              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                <div>
                  Ngân hàng: <strong style={{ color: 'var(--text-primary)' }}>{paymentMode === 'SEPAY_AUTO' ? SEPAY_DEFAULT.bankCode : bankName}</strong> ·
                  STK: <strong style={{ color: 'var(--text-primary)' }}>{paymentMode === 'SEPAY_AUTO' ? SEPAY_DEFAULT.bankAccount : (bankAccount || 'Theo ảnh QR')}</strong>
                </div>
                <div>Chủ TK: <strong style={{ color: 'var(--text-primary)' }}>{paymentMode === 'SEPAY_AUTO' ? SEPAY_DEFAULT.accountHolder : (bankOwner || 'CHƯA NHẬP')}</strong></div>
                {(landlordZalo || landlordFacebook || landlordEmail) && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--border-color)', fontSize: 11.5 }}>
                    {landlordZalo && <div>💬 Zalo: <strong>{landlordZalo}</strong></div>}
                    {landlordFacebook && <div>🌐 FB: <strong>{landlordFacebook}</strong></div>}
                    {landlordEmail && <div>✉️ Gmail: <strong>{landlordEmail}</strong></div>}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="submit"
                disabled={submitting || !contractId}
                className="btn btn-primary"
                style={{
                  padding: '13px 20px', fontWeight: 800, fontSize: '15px',
                  background: 'linear-gradient(135deg, #16a34a, #15803d)',
                  borderColor: '#16a34a', color: '#ffffff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  cursor: submitting || !contractId ? 'not-allowed' : 'pointer'
                }}
              >
                {submitting ? <><Loader2 size={18} className="animate-spin" /> Đang tạo & gửi hóa đơn...</> : <><Check size={18} /> Xác Nhận & Gửi Hóa Đơn</>}
              </button>

              {onCancel && (
                <button type="button" onClick={onCancel} className="btn btn-outline" style={{ padding: '10px 16px', fontWeight: 600, fontSize: 13.5 }}>
                  Hủy bỏ
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      {/* ZOOM LIGHTBOX FOR QR PREVIEW */}
      {zoomQrPreview && qrPreviewUrl && (
        <div
          onClick={() => setZoomQrPreview(false)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(2, 6, 23, 0.88)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 10050, padding: 24, cursor: 'zoom-out'
          }}
        >
          <div className="qr-safe-white" style={{ padding: 20, borderRadius: 20, maxWidth: '90vw', maxHeight: '90vh', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <img src={qrPreviewUrl} alt="Zoom QR" style={{ maxWidth: '75vw', maxHeight: '72vh', objectFit: 'contain', display: 'block', margin: '0 auto' }} />
            <button type="button" onClick={() => setZoomQrPreview(false)} className="btn btn-primary" style={{ marginTop: 14, padding: '8px 24px' }}>
              Đóng ảnh phóng to
            </button>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 900px) {
          .bill-create-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
};

export default LandlordCreateBill;
