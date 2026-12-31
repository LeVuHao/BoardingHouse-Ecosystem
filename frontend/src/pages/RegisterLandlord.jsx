
import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  QrCode,
  PhoneCall,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Copy,
  Building,
  KeyRound,
  ArrowRight,
  ExternalLink,
  Clock,
  RefreshCw,
  Info
} from "lucide-react";
import toast from "react-hot-toast";

import { authApi } from "../api/apiClient";
import { useAuth } from "../context/AuthContext";
import GoogleButton from "../components/GoogleButton";

const RegisterLandlord = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState("online"); // 'online' | 'offline'

  // Form states
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [idCardNumber, setIdCardNumber] = useState("");
  const [desiredPassword, setDesiredPassword] = useState("");
  const [loading, setLoading] = useState(false);


  // QR / Application submission result
  const [submittedData, setSubmittedData] = useState(null);
  const [copiedField, setCopiedField] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Tự động điền thông tin nếu cư dân đã đăng nhập
  useEffect(() => {
    if (user) {
      if (user.fullName && !fullName) setFullName(user.fullName);
      if (user.email && !email) setEmail(user.email);
      if (user.phoneNumber && !phoneNumber) setPhoneNumber(user.phoneNumber);
      if (user.idCardNumber && !idCardNumber) setIdCardNumber(user.idCardNumber);
    }
  }, [user]);

  const copyToClipboard = (text, field) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    toast.success(`Đã sao chép ${field}!`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleRegisterOnline = async (e) => {
    e.preventDefault();
    if (!user && (!desiredPassword || desiredPassword.length < 6)) {
      toast.error("Mật khẩu mong muốn phải có ít nhất 6 ký tự");
      return;
    }
    if (desiredPassword && desiredPassword.length < 6) {
      toast.error("Mật khẩu mới phải có ít nhất 6 ký tự");
      return;
    }

    setLoading(true);
    try {
      const res = await authApi.createLandlordRequest({
        fullName,
        email: user?.email || email,
        phoneNumber,
        idCardNumber,
        desiredPassword: desiredPassword || undefined,
        amount: 5000,
      });

      const responseData = res.data?.data || res.data;
      setSubmittedData(responseData);
      if (responseData?.paymentCode) {
        sessionStorage.setItem("roomily_landlord_request_code", responseData.paymentCode);
      }
      toast.success("Đã tạo yêu cầu thành công! Vui lòng quét mã VietQR để hoàn tất nạp tiền.");
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Đăng ký thất bại, vui lòng kiểm tra lại.";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // Khôi phục trạng thái đơn khi F5 / Refresh trang hoặc mở lại tab
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const codeFromUrl = urlParams.get("code");
    const savedCode = codeFromUrl || sessionStorage.getItem("roomily_landlord_request_code");

    if (savedCode && !submittedData) {
      authApi.getLandlordRequestStatus(savedCode)
        .then((res) => {
          const data = res.data?.data || res.data;
          if (data && data.paymentCode) {
            setSubmittedData(data);
          }
        })
        .catch(() => {
          sessionStorage.removeItem("roomily_landlord_request_code");
        });
    }
  }, []);

  const handleResetApplication = () => {
    if (window.confirm("Bạn có chắc muốn tạo lại đơn mới? Thông tin đơn hiện tại sẽ được đóng.")) {
      sessionStorage.removeItem("roomily_landlord_request_code");
      setSubmittedData(null);
    }
  };

  // Auto-polling kiểm tra trạng thái thanh toán mỗi 5 giây
  useEffect(() => {
    let timer = null;
    if (submittedData?.paymentCode && submittedData?.status === "PENDING") {
      timer = setInterval(async () => {
        try {
          const res = await authApi.getLandlordRequestStatus(submittedData.paymentCode);
          const data = res.data?.data || res.data;
          if (data && data.status !== submittedData.status) {
            setSubmittedData(data);
            if (data.status === "APPROVED") {
              sessionStorage.removeItem("roomily_landlord_request_code");
              toast.success("🎉 Tiền đã vào tài khoản! Tài khoản Chủ trọ của bạn đã được kích hoạt thành công!");
            } else if (data.status === "REJECTED") {
              toast.error("Đơn đăng ký bị từ chối: " + (data.rejectionReason || "Không hợp lệ"));
            }
          }
        } catch {
          // im lặng khi poll
        }
      }, 5000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [submittedData]);

  const checkPaymentStatus = async () => {
    if (!submittedData?.paymentCode) return;
    setCheckingStatus(true);
    try {
      const res = await authApi.getLandlordRequestStatus(submittedData.paymentCode);
      const data = res.data?.data || res.data;
      setSubmittedData(data);
      if (data.status === "APPROVED") {
        sessionStorage.removeItem("roomily_landlord_request_code");
        toast.success("🎉 Tài khoản Chủ trọ của bạn đã được Admin phê duyệt kích hoạt! Bạn có thể đăng nhập ngay.");
      } else if (data.status === "REJECTED") {
        toast.error("Yêu cầu của bạn đã bị từ chối: " + (data.rejectionReason || "Chưa rõ lý do"));
      } else {
        toast("Đơn đăng ký đang ở trạng thái: Chờ đối soát giao dịch chuyển khoản.", { icon: "⏳" });
      }
    } catch (err) {
      toast.error("Không kiểm tra được trạng thái lúc này.");
    } finally {
      setCheckingStatus(false);
    }
  };

  return (
    <div style={{ minHeight: "calc(100vh - 70px)", background: "linear-gradient(135deg, #F8FAFC 0%, #EEF2F6 100%)", padding: "40px 16px" }}>
      <div style={{ maxWidth: 1080, margin: "0 auto" }}>
        
        {/* Header banner */}
        <div
          style={{
            background: "linear-gradient(135deg, #1E1B4B 0%, #312E81 50%, #4338CA 100%)",
            borderRadius: 24,
            padding: "36px 32px",
            color: "#FFFFFF",
            boxShadow: "0 20px 35px -10px rgba(49, 46, 129, 0.3)",
            marginBottom: 32,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 24,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <div style={{ maxWidth: 620, zIndex: 2 }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "rgba(255,255,255,0.15)", padding: "6px 14px", borderRadius: 20, fontSize: 13, fontWeight: 600, backdropFilter: "blur(8px)", marginBottom: 14 }}>
              <Sparkles size={16} color="#FDE047" /> ĐẶC QUYỀN ĐỐI TÁC CHỦ TRỌ
            </div>
            <h1 style={{ fontSize: "2rem", fontWeight: 800, margin: "0 0 10px 0", letterSpacing: "-0.5px", lineHeight: 1.25 }}>
              Trở thành Chủ Trọ Xác Thực tại Roomily
            </h1>
            <p style={{ margin: 0, color: "#E0E7FF", fontSize: "0.95rem", lineHeight: 1.6 }}>
              Để đảm bảo môi trường phòng trọ an toàn, minh bạch và chống tin ảo, mọi tài khoản Chủ trọ đều được kiểm duyệt & cấp quyền trực tiếp bởi Ban Quản Trị Hệ Thống.
            </p>
          </div>

          <div style={{ background: "rgba(255,255,255,0.1)", borderRadius: 16, padding: "18px 24px", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.2)", zIndex: 2, minWidth: 220, textAlign: "center" }}>
            <div style={{ fontSize: 13, color: "#C7D2FE", marginBottom: 4 }}>Phí kích hoạt (Demo Test)</div>
            <div style={{ fontSize: "1.85rem", fontWeight: 800, color: "#FDE047" }}>5.000đ</div>
            <div style={{ fontSize: 12, color: "#E0E7FF", marginTop: 4 }}>Đăng bài không giới hạn & Quản lý phòng</div>
          </div>
        </div>

        {/* Tab Selection */}
        <div style={{ display: "flex", gap: 12, marginBottom: 28, background: "var(--bg-card)", padding: 6, borderRadius: 16, border: "1px solid var(--border)", width: "fit-content", boxShadow: "var(--shadow-soft)" }}>
          <button
            onClick={() => setActiveTab("online")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 22px",
              borderRadius: 12,
              border: "none",
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
              transition: "all 0.2s ease",
              background: activeTab === "online" ? "#4F46E5" : "transparent",
              color: activeTab === "online" ? "#FFFFFF" : "var(--text-muted)",
              boxShadow: activeTab === "online" ? "0 4px 12px rgba(79, 70, 229, 0.25)" : "none",
            }}
          >
            <QrCode size={18} /> Đăng Ký Online (VietQR SePay)
          </button>

          <button
            onClick={() => setActiveTab("offline")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 22px",
              borderRadius: 12,
              border: "none",
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
              transition: "all 0.2s ease",
              background: activeTab === "offline" ? "#4F46E5" : "transparent",
              color: activeTab === "offline" ? "#FFFFFF" : "var(--text-muted)",
              boxShadow: activeTab === "offline" ? "0 4px 12px rgba(79, 70, 229, 0.25)" : "none",
            }}
          >
            <PhoneCall size={18} /> Hỗ Trợ Hotline / Tạo Trực Tiếp
          </button>
        </div>

        {/* TAB 1: ONLINE REGISTRATION */}
        {activeTab === "online" && (
          <div>
            {user?.role === "LANDLORD" ? (
              <div style={{ background: "var(--bg-card)", borderRadius: 24, padding: "48px 32px", border: "1px solid var(--border)", textAlign: "center", boxShadow: "var(--shadow-soft)", maxWidth: 640, margin: "0 auto" }}>
                <div style={{ width: 68, height: 68, borderRadius: "50%", background: "rgba(16, 185, 129, 0.15)", color: "#10b981", display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
                  <CheckCircle2 size={40} />
                </div>
                <h3 style={{ fontSize: "1.5rem", fontWeight: 800, color: "var(--ink)", margin: "0 0 10px 0" }}>
                  Bạn hiện đã là Chủ Trọ trên Roomily!
                </h3>
                <p style={{ color: "var(--text-muted)", fontSize: 14.5, margin: "0 auto 28px auto", lineHeight: 1.6 }}>
                  Tài khoản <strong>{user.email}</strong> của bạn đã có đầy đủ đặc quyền của Chủ trọ xác thực. Bạn có thể đăng tin phòng mới hoặc truy cập khu vực quản lý trọ ngay bây giờ.
                </p>
                <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
                  <Link to="/landlord/management" className="btn btn-primary" style={{ padding: "12px 28px", fontWeight: 700 }}>
                    Quản lý trọ của tôi
                  </Link>
                  <Link to="/forum/create" className="btn btn-outline" style={{ padding: "12px 28px", fontWeight: 700 }}>
                    + Đăng tin phòng mới
                  </Link>
                </div>
              </div>
            ) : !submittedData ? (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 28 }}>
                {/* Form Registration */}
                <div style={{ background: "var(--bg-card)", borderRadius: 20, padding: 32, border: "1px solid var(--border)", boxShadow: "var(--shadow-soft)" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: "var(--primary-light)", color: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Building size={20} />
                    </div>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, color: "var(--ink)" }}>
                        {user ? "Nâng cấp tài khoản lên Chủ trọ" : "Điền thông tin tài khoản"}
                      </h3>
                      <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>
                        {user ? "Nâng cấp tài khoản cư dân hiện tại để quản lý & đăng tin trọ" : "Nhập thông tin và mật khẩu bạn mong muốn tạo"}
                      </p>
                    </div>
                  </div>

                  {user && (
                    <div style={{ background: "rgba(79, 70, 229, 0.08)", border: "1px solid rgba(79, 70, 229, 0.25)", borderRadius: 14, padding: "12px 16px", marginBottom: 18, display: "flex", alignItems: "center", gap: 12 }}>
                      <Sparkles size={20} color="#4f46e5" style={{ flexShrink: 0 }} />
                      <div style={{ fontSize: 13, color: "var(--ink)", lineHeight: 1.45 }}>
                        Tài khoản hiện tại: <strong>{user.fullName || user.email}</strong> ({user.email}). Hệ thống sẽ nâng cấp trực tiếp quyền Chủ trọ cho tài khoản này ngay khi xác nhận thanh toán.
                      </div>
                    </div>
                  )}

                  <form onSubmit={handleRegisterOnline} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div>
                      <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 6 }}>
                        Họ và tên chủ trọ <span style={{ color: "#EF4444" }}>*</span>
                      </label>
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                      />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                      <div>
                        <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 6 }}>
                          Email đăng nhập <span style={{ color: "#EF4444" }}>*</span>
                        </label>
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={Boolean(user)}
                          placeholder="chutro@gmail.com"
                          style={{
                            width: "100%",
                            padding: "10px 14px",
                            borderRadius: 10,
                            border: "1px solid var(--border)",
                            background: user ? "rgba(0,0,0,0.04)" : "var(--bg-primary)",
                            color: "var(--ink)",
                            fontSize: 14,
                            outline: "none",
                            boxSizing: "border-box",
                            cursor: user ? "not-allowed" : "text"
                          }}
                        />
                        {user && (
                          <span style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4, display: "block" }}>
                            Email cố định theo tài khoản đang đăng nhập
                          </span>
                        )}
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 6 }}>
                          Số điện thoại Zalo <span style={{ color: "#EF4444" }}>*</span>
                        </label>
                        <input
                          required
                          value={phoneNumber}
                          onChange={(e) => setPhoneNumber(e.target.value)}
                          placeholder="0912345678"
                          style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                        />
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                      <div>
                        <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 6 }}>
                          Số CCCD / CMND
                        </label>
                        <input
                          value={idCardNumber}
                          onChange={(e) => setIdCardNumber(e.target.value)}
                          placeholder="077099xxxxxx"
                          style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 6 }}>
                          {user ? "Mật khẩu mới (Tùy chọn)" : <>Mật khẩu mong muốn <span style={{ color: "#EF4444" }}>*</span></>}
                        </label>
                        <input
                          required={!user}
                          type="password"
                          value={desiredPassword}
                          onChange={(e) => setDesiredPassword(e.target.value)}
                          placeholder={user ? "Để trống để giữ mật khẩu hiện tại" : "Mật khẩu từ 6 ký tự"}
                          style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                        />
                      </div>
                    </div>

                    <div style={{ background: "var(--bg-primary)", padding: "14px 16px", borderRadius: 12, border: "1px dashed var(--border)", fontSize: 13, color: "var(--ink-2)", display: "flex", gap: 10 }}>
                      <Info size={18} color="var(--primary)" style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        Sau khi bấm <strong>"{user ? "Tiếp tục nâng cấp qua VietQR" : "Tiếp tục thanh toán VietQR"}"</strong>, hệ thống sẽ tự sinh mã QR thanh toán chuẩn ngân hàng kèm mã định danh duy nhất của bạn.
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      style={{
                        marginTop: 10,
                        padding: "14px",
                        borderRadius: 12,
                        border: "none",
                        background: "linear-gradient(135deg, #4F46E5 0%, #3730A3 100%)",
                        color: "#FFFFFF",
                        fontWeight: 700,
                        fontSize: 15,
                        cursor: loading ? "not-allowed" : "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                        boxShadow: "0 4px 14px rgba(79, 70, 229, 0.35)",
                      }}
                    >
                      {loading ? (
                        <>Đang xử lý...</>
                      ) : (
                        <>{user ? "Tiến hành nâng cấp tài khoản VietQR" : "Tiếp tục thanh toán VietQR"} <ArrowRight size={18} /></>
                      )}
                    </button>
                  </form>
                </div>

                {/* Benefits / Guide Column */}
                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                  <div style={{ background: "var(--bg-card)", borderRadius: 20, padding: 28, border: "1px solid var(--border)" }}>
                    <h3 style={{ margin: "0 0 16px 0", fontSize: "1.15rem", fontWeight: 700, color: "var(--ink)", display: "flex", alignItems: "center", gap: 8 }}>
                      <ShieldCheck size={22} color="#10B981" /> Quyền lợi khi kích hoạt Chủ trọ
                    </h3>
                    <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 12, color: "var(--ink-2)", fontSize: 14 }}>
                      <li><strong>Tích xanh Xác thực:</strong> Bài đăng được ưu tiên top đầu diễn đàn và bản đồ tìm kiếm.</li>
                      <li><strong>Quản lý phòng trọ:</strong> Tự do thêm phòng, sửa thông tin, giá điện nước, tiện ích.</li>
                      <li><strong>Tạo hóa đơn & Hợp đồng:</strong> Hỗ trợ lập hóa đơn tiền phòng trực tuyến nhanh gọn.</li>
                      <li><strong>Hỗ trợ 24/7 từ Admin:</strong> Được hỗ trợ kỹ thuật và đẩy tin VIP khi có nhu cầu.</li>
                    </ul>
                  </div>

                  {!user ? (
                    <div style={{ background: "var(--bg-primary)", borderRadius: 20, padding: 24, border: "1px solid var(--border)" }}>
                      <h4 style={{ margin: "0 0 10px 0", color: "var(--ink)", fontSize: "1rem" }}>Đã có tài khoản?</h4>
                      <p style={{ margin: "0 0 16px 0", fontSize: 13.5, color: "var(--text-muted)" }}>Nếu bạn đã được Admin cấp tài khoản hoặc đăng ký trước đó, hãy đăng nhập ngay.</p>
                      <Link to="/login" style={{ display: "inline-block", padding: "10px 18px", borderRadius: 10, background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--ink)", fontWeight: 600, fontSize: 14, textDecoration: "none" }}>
                        Đăng nhập ngay
                      </Link>
                    </div>
                  ) : (
                    <div style={{ background: "var(--bg-primary)", borderRadius: 20, padding: 24, border: "1px solid var(--border)" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                        <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#10B981" }}></div>
                        <h4 style={{ margin: 0, color: "var(--ink)", fontSize: "1rem" }}>Tài khoản hợp lệ</h4>
                      </div>
                      <p style={{ margin: 0, fontSize: 13.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
                        Bạn đang nâng cấp trực tiếp tài khoản cư dân hiện tại mà không cần tạo mới hay đăng ký lại email. Mọi lịch sử và thông tin sẽ được giữ nguyên.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* SUBMITTED STEP: VIETQR DISPLAY & PAYMENT INSTRUCTIONS */
              <div style={{ background: "var(--bg-card)", borderRadius: 24, padding: "36px 32px", border: "1px solid var(--border)", boxShadow: "var(--shadow-card)" }}>
                {submittedData.status === "APPROVED" && (
                  <div style={{ background: "rgba(16, 185, 129, 0.15)", border: "1px solid rgba(16, 185, 129, 0.3)", borderRadius: 16, padding: "20px 24px", marginBottom: 28, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 44, height: 44, borderRadius: "50%", background: "#10B981", color: "#FFFFFF", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <CheckCircle2 size={24} />
                      </div>
                      <div>
                        <h4 style={{ margin: "0 0 2px 0", fontSize: "1.1rem", fontWeight: 800, color: "#10B981" }}>
                          KÍCH HOẠT TÀI KHOẢN CHỦ TRỌ THÀNH CÔNG!
                        </h4>
                        <p style={{ margin: 0, fontSize: 13.5, color: "var(--ink-2)" }}>
                          Admin & SePay đã xác nhận giao dịch. Tài khoản <strong>{submittedData.email}</strong> của bạn đã được nâng cấp lên Chủ trọ. Vui lòng đăng nhập lại để làm mới phiên phân quyền.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        logout();
                        navigate("/login");
                      }}
                      style={{
                        padding: "12px 24px",
                        borderRadius: 12,
                        background: "#059669",
                        color: "#FFFFFF",
                        border: "none",
                        cursor: "pointer",
                        fontWeight: 700,
                        fontSize: 14,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        boxShadow: "0 4px 14px rgba(5, 150, 105, 0.35)",
                      }}
                    >
                      Đăng nhập lại để áp dụng quyền <ArrowRight size={16} />
                    </button>
                  </div>
                )}

                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: 20, marginBottom: 28, gap: 16 }}>
                  <div>
                    <span style={{
                      display: "inline-block",
                      background: submittedData.status === "APPROVED" ? "rgba(16, 185, 129, 0.2)" : submittedData.status === "REJECTED" ? "rgba(239, 68, 68, 0.2)" : "rgba(245, 158, 11, 0.2)",
                      color: submittedData.status === "APPROVED" ? "#10B981" : submittedData.status === "REJECTED" ? "#EF4444" : "#F59E0B",
                      padding: "4px 12px",
                      borderRadius: 20,
                      fontSize: 12.5,
                      fontWeight: 700,
                      marginBottom: 8
                    }}>
                      {submittedData.status === "APPROVED" ? "✅ ĐÃ ĐƯỢC DUYỆT & KÍCH HOẠT" : submittedData.status === "REJECTED" ? "❌ ĐÃ BỊ TỪ CHỐI" : "⏳ CHỜ THANH TOÁN & ĐỐI SOÁT"}
                    </span>
                    <h2 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 800, color: "var(--ink)" }}>
                      Thanh toán kích hoạt tài khoản Chủ Trọ
                    </h2>
                  </div>

                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={handleResetApplication}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 14px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "var(--bg-primary)",
                        color: "var(--text-muted)",
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                      title="Hủy đơn này để đăng ký lại"
                    >
                      Tạo đơn mới
                    </button>
                    <button
                      onClick={checkPaymentStatus}
                      disabled={checkingStatus}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 16px",
                        borderRadius: 10,
                        border: "1px solid var(--border)",
                        background: "var(--bg-primary)",
                        color: "var(--ink)",
                        fontWeight: 600,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      <RefreshCw size={14} className={checkingStatus ? "animate-spin" : ""} /> Kiểm tra trạng thái
                    </button>
                    {submittedData.status === "APPROVED" && (
                      <Link
                        to="/login"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "8px 18px",
                          borderRadius: 10,
                          background: "#10B981",
                          color: "#FFFFFF",
                          fontWeight: 700,
                          fontSize: 13,
                          textDecoration: "none",
                        }}
                      >
                        Đăng nhập ngay <ArrowRight size={14} />
                      </Link>
                    )}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 36, alignItems: "start" }}>
                  {/* QR Image Frame */}
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "var(--bg-primary)", padding: 24, borderRadius: 20, border: "1px solid var(--border)" }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text-muted)", marginBottom: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>
                      Quét mã VietQR bằng App Ngân hàng
                    </div>
                    <div style={{ background: "#FFFFFF", padding: 12, borderRadius: 16, boxShadow: "0 4px 20px rgba(0,0,0,0.08)", border: "1px solid var(--border)" }}>
                      <img
                        src={submittedData.qrImageUrl || "/qr_bidv_admin.png"}
                        onError={(e) => {
                          e.currentTarget.onerror = null;
                          e.currentTarget.src = "/qr_bidv_admin.png";
                        }}
                        alt="VietQR BIDV LE VU HAO"
                        style={{ width: 280, height: 280, objectFit: "contain", display: "block" }}
                      />
                    </div>
                    <div style={{ marginTop: 14, fontSize: 12.5, color: "var(--text-muted)", textAlign: "center", maxWidth: 280 }}>
                      Mở ứng dụng ngân hàng bất kỳ (BIDV, Vietcombank, MB, Techcombank,...) và quét mã trên.
                    </div>
                  </div>

                  {/* Transfer Details & Manual Info */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: "var(--ink)", marginBottom: -4 }}>
                      Hoặc chuyển khoản thủ công theo thông tin:
                    </div>

                    <div style={{ background: "var(--bg-primary)", borderRadius: 14, padding: "14px 18px", border: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Ngân hàng thụ hưởng</div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)" }}>{submittedData.bankName || "BIDV (PGD Phù Cát)"}</div>
                      </div>
                      <span style={{ background: "var(--primary-light)", color: "var(--primary)", padding: "4px 8px", borderRadius: 6, fontSize: 12, fontWeight: 700 }}>BIDV</span>
                    </div>

                    <div style={{ background: "var(--bg-primary)", borderRadius: 14, padding: "14px 18px", border: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Số tài khoản / Mã ID QR</div>
                        <div style={{ fontSize: 17, fontWeight: 800, color: "var(--ink)", letterSpacing: 0.5 }}>{submittedData.bankAccount || "8890014407"}</div>
                      </div>
                      <button
                        onClick={() => copyToClipboard(submittedData.bankAccount || "8890014407", "Số tài khoản / Mã ID QR")}
                        style={{ background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--ink)", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
                      >
                        <Copy size={13} /> {copiedField === "Số tài khoản / Mã ID QR" ? "Đã chép" : "Sao chép"}
                      </button>
                    </div>

                    <div style={{ background: "var(--bg-primary)", borderRadius: 14, padding: "14px 18px", border: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Tên chủ tài khoản</div>
                        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--ink)" }}>{submittedData.accountHolder}</div>
                      </div>
                      <CheckCircle2 size={18} color="#10B981" />
                    </div>

                    <div style={{ background: "rgba(239, 68, 68, 0.1)", borderRadius: 14, padding: "14px 18px", border: "1px solid rgba(239, 68, 68, 0.3)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontSize: 12, color: "#EF4444", fontWeight: 600 }}>Nội dung chuyển khoản (Bắt buộc chính xác)</div>
                        <div style={{ fontSize: 16, fontWeight: 800, color: "#EF4444", fontFamily: "monospace" }}>{submittedData.paymentCode}</div>
                      </div>
                      <button
                        onClick={() => copyToClipboard(submittedData.paymentCode, "Nội dung chuyển khoản")}
                        style={{ background: "var(--bg-card)", border: "1px solid rgba(239, 68, 68, 0.4)", color: "#EF4444", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
                      >
                        <Copy size={13} /> {copiedField === "Nội dung chuyển khoản" ? "Đã chép" : "Sao chép"}
                      </button>
                    </div>

                    <div style={{ background: "rgba(16, 185, 129, 0.1)", borderRadius: 14, padding: "14px 18px", border: "1px solid rgba(16, 185, 129, 0.3)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div>
                        <div style={{ fontSize: 12, color: "#10B981" }}>Số tiền thanh toán</div>
                        <div style={{ fontSize: 18, fontWeight: 800, color: "#10B981" }}>
                          {Number(submittedData.amount || 199000).toLocaleString("vi-VN")} đ
                        </div>
                      </div>
                      <button
                        onClick={() => copyToClipboard(String(submittedData.amount || 199000), "Số tiền")}
                        style={{ background: "var(--bg-card)", border: "1px solid rgba(16, 185, 129, 0.4)", color: "#10B981", borderRadius: 8, padding: "6px 12px", fontSize: 12, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", gap: 4 }}
                      >
                        <Copy size={13} /> {copiedField === "Số tiền" ? "Đã chép" : "Sao chép"}
                      </button>
                    </div>

                    <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
                      <button
                        onClick={() => setSubmittedData(null)}
                        style={{ flex: 1, padding: "10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-card)", fontWeight: 600, fontSize: 13, cursor: "pointer", color: "var(--ink)" }}
                      >
                        Đăng ký đơn khác
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: OFFLINE / HOTLINE SUPPORT & SUBMIT DIRECT REQUEST */}
        {activeTab === "offline" && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 28 }}>
            {/* Form gửi yêu cầu tạo trực tiếp */}
            <div style={{ background: "var(--bg-card)", borderRadius: 20, padding: 32, border: "1px solid var(--border)", boxShadow: "var(--shadow-soft)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: "rgba(239, 68, 68, 0.15)", color: "#EF4444", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <PhoneCall size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 700, color: "var(--ink)" }}>Gửi Yêu Cầu Hỗ Trợ Tạo Trực Tiếp</h3>
                  <p style={{ margin: 0, fontSize: 13, color: "var(--text-muted)" }}>Admin sẽ liên hệ gọi điện / Zalo và kích hoạt tài khoản theo yêu cầu</p>
                </div>
              </div>

              <form onSubmit={handleRegisterOnline} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 4 }}>
                    Họ và tên của bạn <span style={{ color: "#EF4444" }}>*</span>
                  </label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 4 }}>
                      Số điện thoại Zalo <span style={{ color: "#EF4444" }}>*</span>
                    </label>
                    <input
                      required
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="0912345678"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 4 }}>
                      Email muốn đăng ký <span style={{ color: "#EF4444" }}>*</span>
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="chutro@gmail.com"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 4 }}>
                      Mật khẩu mong muốn <span style={{ color: "#EF4444" }}>*</span>
                    </label>
                    <input
                      required
                      type="password"
                      value={desiredPassword}
                      onChange={(e) => setDesiredPassword(e.target.value)}
                      placeholder="Tùy chọn mật khẩu"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: "var(--ink-2)", marginBottom: 4 }}>
                      Số CCCD / CMND
                    </label>
                    <input
                      value={idCardNumber}
                      onChange={(e) => setIdCardNumber(e.target.value)}
                      placeholder="077099xxxxxx"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-primary)", color: "var(--ink)", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                    />
                  </div>
                </div>

                <div style={{ background: "rgba(99, 102, 241, 0.12)", padding: "12px 16px", borderRadius: 12, border: "1px solid rgba(99, 102, 241, 0.3)", fontSize: 13, color: "var(--ink)" }}>
                  Sau khi bấm gửi, yêu cầu sẽ được gửi tới bảng điều khiển của Admin. Admin sẽ gọi điện xác nhận và hỗ trợ tạo theo ý bạn.
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  style={{
                    marginTop: 6,
                    padding: "13px",
                    borderRadius: 12,
                    border: "none",
                    background: "linear-gradient(135deg, #EF4444 0%, #B91C1C 100%)",
                    color: "#FFFFFF",
                    fontWeight: 700,
                    fontSize: 15,
                    cursor: loading ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    boxShadow: "0 4px 14px rgba(239, 68, 68, 0.35)",
                  }}
                >
                  {loading ? "Đang gửi..." : <>Gửi Yêu Cầu Tới Admin Ngay <ArrowRight size={18} /></>}
                </button>
              </form>
            </div>

            {/* Thông tin hotline & liên hệ Admin */}
            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div style={{ background: "var(--bg-card)", borderRadius: 20, padding: 28, border: "1px solid var(--border)" }}>
                <h4 style={{ margin: "0 0 14px 0", color: "var(--ink)", fontSize: "1.1rem", fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>
                  <PhoneCall size={20} color="#EF4444" /> Hotline Gọi Điện Trực Tiếp
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg-primary)", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)" }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Số Hotline Admin:</span>
                    <a href="tel:0348108630" style={{ fontSize: 15, fontWeight: 800, color: "#EF4444", textDecoration: "none" }}>0348.108.630</a>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg-primary)", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)" }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Zalo hỗ trợ:</span>
                    <a href="https://zalo.me/0348108630" target="_blank" rel="noreferrer" style={{ fontSize: 13.5, fontWeight: 700, color: "var(--ink)", textDecoration: "none" }}>0348.108.630 (Lê Vũ Hảo)</a>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--bg-primary)", padding: "10px 14px", borderRadius: 10, border: "1px solid var(--border)" }}>
                    <span style={{ fontSize: 13, color: "var(--text-muted)" }}>Email quản trị:</span>
                    <a href="mailto:levuhao10jq@gmail.com" style={{ fontSize: 13.5, fontWeight: 600, color: "var(--primary)", textDecoration: "none" }}>levuhao10jq@gmail.com</a>
                  </div>
                </div>
              </div>

              <div style={{ background: "var(--bg-card)", borderRadius: 20, padding: 28, border: "1px solid var(--border)", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center" }}>
                <div style={{ width: 52, height: 52, borderRadius: "50%", background: "var(--primary-light)", color: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 12 }}>
                  <KeyRound size={26} />
                </div>
                <h4 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--ink)", margin: "0 0 6px 0" }}>
                  Bạn là Quản Trị Viên (Admin)?
                </h4>
                <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 16px 0" }}>
                  Vào trang quản trị nội bộ để tạo tài khoản Chủ trọ trực tiếp hoặc duyệt đơn từ khách hàng.
                </p>
                <Link
                  to="/admin/landlord-requests"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "10px 20px",
                    borderRadius: 10,
                    background: "var(--primary)",
                    color: "#FFFFFF",
                    fontWeight: 700,
                    fontSize: 13.5,
                    textDecoration: "none",
                    boxShadow: "var(--shadow-soft)",
                  }}
                >
                  Vào Duyệt Đăng Ký Chủ Trọ <ExternalLink size={15} />
                </Link>
              </div>
            </div>
          </div>
        )}



      </div>
    </div>
  );
};

export default RegisterLandlord;
