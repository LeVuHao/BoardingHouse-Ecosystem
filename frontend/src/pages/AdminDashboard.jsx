import React, { useState, useEffect, useMemo } from "react";
import { adminApi } from "../api/apiClient";
import {
  Users,
  Building2,
  DoorOpen,
  Ban,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
  CheckCircle2,
  XCircle,
  FileText,
  UserCheck,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import toast from "react-hot-toast";

const ROOM_COLORS = ["#8B5CF6", "#10B981", "#94A3B8"];
const UPGRADE_COLORS = ["#10B981", "#F59E0B", "#EF4444"];
const POST_COLORS = ["#3B82F6", "#F59E0B", "#8B5CF6", "#06B6D4", "#EF4444"];

function computeMoM(series, field) {
  if (!Array.isArray(series) || series.length === 0) {
    return { current: 0, prev: 0, diff: 0, pctLabel: "0%" };
  }
  const current = Number(series[series.length - 1]?.[field] || 0);
  const prev = series.length >= 2 ? Number(series[series.length - 2]?.[field] || 0) : 0;
  const diff = current - prev;
  if (prev === 0) {
    return {
      current,
      prev,
      diff,
      pctLabel: current > 0 ? `+${current} mới` : "0",
    };
  }
  const pct = Math.round((diff / prev) * 100);
  return {
    current,
    prev,
    diff,
    pctLabel: `${diff >= 0 ? "+" : ""}${diff} (${pct >= 0 ? "+" : ""}${pct}%)`,
  };
}

const ChartCardTooltip = ({ active, payload, label }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      style={{
        background: "var(--bg-card)",
        border: "1px solid var(--border-color)",
        borderRadius: "10px",
        padding: "10px 14px",
        boxShadow: "0 10px 25px rgba(0,0,0,0.18)",
        fontSize: "12.5px",
      }}
    >
      <div style={{ fontWeight: 800, color: "var(--text-primary)", marginBottom: "6px" }}>
        Tháng {label}
      </div>
      {payload.map((item, idx) => (
        <div
          key={idx}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "14px",
            marginBottom: "3px",
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--text-secondary)" }}>
            <span
              style={{
                width: "9px",
                height: "9px",
                borderRadius: "50%",
                background: item.color || item.fill,
                display: "inline-block",
              }}
            />
            {item.name}:
          </span>
          <strong style={{ color: "var(--text-primary)" }}>{item.value}</strong>
        </div>
      ))}
    </div>
  );
};

const PieLegendList = ({ items }) => {
  const total = items.reduce((s, x) => s + Number(x.value || 0), 0);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "7px", marginTop: "8px" }}>
      {items.map((item) => {
        const val = Number(item.value || 0);
        const pct = total > 0 ? Math.round((val / total) * 100) : 0;
        return (
          <div
            key={item.name}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "12.5px",
              padding: "4px 6px",
              borderRadius: "6px",
              background: "rgba(148, 163, 184, 0.06)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", color: "var(--text-secondary)" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "3px",
                  background: item.color,
                  flexShrink: 0,
                }}
              />
              {item.name}
            </span>
            <span style={{ fontWeight: 700, color: "var(--text-primary)" }}>
              {val} <span style={{ color: "var(--text-secondary)", fontWeight: 500 }}>({pct}%)</span>
            </span>
          </div>
        );
      })}
    </div>
  );
};

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [rangeMonths, setRangeMonths] = useState(6); // 3 | 6
  const [filterRole, setFilterRole] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");

  const loadData = async () => {
    setLoadingStats(true);
    try {
      const [statsRes, usersRes] = await Promise.all([
        adminApi.getStats(),
        adminApi.getUsers({
          role: filterRole || undefined,
          status: filterStatus || undefined,
          keyword: debouncedKeyword || undefined,
        }),
      ]);
      setStats(statsRes.data || {});
      const pageData = usersRes.data || {};
      setUsers(pageData.content || []);
    } catch (err) {
      console.error(err);
      toast.error("Không thể tải dữ liệu thống kê quản trị");
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(searchKeyword), 400);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterRole, filterStatus, debouncedKeyword]);

  const handleToggleStatus = async (userId, currentStatus) => {
    const isActive = currentStatus === "ACTIVE";
    if (!window.confirm(isActive ? "Khóa tài khoản này?" : "Mở khóa tài khoản này?")) return;

    try {
      if (isActive) {
        await adminApi.lockUser(userId);
        toast.success("Đã khóa tài khoản");
      } else {
        await adminApi.unlockUser(userId);
        toast.success("Đã mở khóa tài khoản");
      }
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || "Lỗi cập nhật");
    }
  };

  // Real time series sliced by 3 or 6 months
  const fullSeries = useMemo(() => {
    return Array.isArray(stats?.monthlyGrowth) ? stats.monthlyGrowth : [];
  }, [stats]);

  const visibleSeries = useMemo(() => {
    if (rangeMonths === 3 && fullSeries.length > 3) {
      return fullSeries.slice(fullSeries.length - 3);
    }
    return fullSeries;
  }, [fullSeries, rangeMonths]);

  // Posts series enriched with up/down flag vs previous month
  const postsSeries = useMemo(() => {
    return visibleSeries.map((item, idx) => {
      const prevVal = idx > 0 ? Number(visibleSeries[idx - 1].newPosts || 0) : Number(item.newPosts || 0);
      const curVal = Number(item.newPosts || 0);
      const delta = idx > 0 ? curVal - prevVal : 0;
      return {
        ...item,
        delta,
        isDecrease: idx > 0 && curVal < prevVal,
      };
    });
  }, [visibleSeries]);

  const landlordDelta = useMemo(() => computeMoM(fullSeries, "landlordUpgrades"), [fullSeries]);
  const tenantDelta = useMemo(() => computeMoM(fullSeries, "newTenantsRenting"), [fullSeries]);
  const postDelta = useMemo(() => computeMoM(fullSeries, "newPosts"), [fullSeries]);
  const userDelta = useMemo(() => computeMoM(fullSeries, "newUsers"), [fullSeries]);

  // Donut 1: Room occupancy (REAL)
  const roomPieItems = useMemo(() => {
    const rented = Number(stats?.rentedRooms || 0);
    const available = Number(stats?.availableRooms || 0);
    const other = Number(stats?.otherRooms || 0);
    return [
      { name: "Phòng đang thuê", value: rented, color: ROOM_COLORS[0] },
      { name: "Phòng còn trống", value: available, color: ROOM_COLORS[1] },
      { name: "Tạm ẩn / Bảo trì", value: other, color: ROOM_COLORS[2] },
    ];
  }, [stats]);

  const occupancyPct = useMemo(() => {
    const total = Number(stats?.totalRooms || 0);
    const rented = Number(stats?.rentedRooms || 0);
    return total > 0 ? Math.round((rented / total) * 100) : 0;
  }, [stats]);

  // Donut 2: Landlord Upgrade Status (REAL)
  const upgradePieItems = useMemo(() => {
    const approved = Number(stats?.approvedLandlordRequests ?? stats?.totalLandlords ?? 0);
    const pending = Number(stats?.pendingLandlordRequests || 0);
    const rejected = Number(stats?.rejectedLandlordRequests || 0);
    return [
      { name: "Đã duyệt / Thành Chủ trọ", value: approved, color: UPGRADE_COLORS[0] },
      { name: "Đang chờ duyệt", value: pending, color: UPGRADE_COLORS[1] },
      { name: "Từ chối", value: rejected, color: UPGRADE_COLORS[2] },
    ];
  }, [stats]);

  // Donut 3: Forum Posts Breakdown (REAL)
  const postPieItems = useMemo(() => {
    return [
      { name: "Còn trống (Đã duyệt)", value: Number(stats?.availablePosts || 0), color: POST_COLORS[0] },
      { name: "Đang tìm ở ghép", value: Number(stats?.roommatePosts || 0), color: POST_COLORS[1] },
      { name: "Đã có người thuê", value: Number(stats?.rentedPosts || 0), color: POST_COLORS[2] },
      { name: "Chờ Admin duyệt", value: Number(stats?.pendingPosts || 0), color: POST_COLORS[3] },
      { name: "Từ chối / Vi phạm", value: Number(stats?.rejectedPosts || 0), color: POST_COLORS[4] },
    ];
  }, [stats]);

  const StatCard = ({ title, value, icon: Icon, deltaInfo, subText, color }) => {
    const diff = deltaInfo?.diff ?? 0;
    const isUp = diff > 0;
    const isDown = diff < 0;

    return (
      <div
        style={{
          background: "var(--bg-card)",
          border: "1px solid var(--border-color)",
          borderRadius: "16px",
          padding: "20px",
          boxShadow: "var(--shadow-soft)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "13px", fontWeight: "600" }}>
              {title}
            </p>
            <h3 style={{ margin: "6px 0 0 0", fontSize: "27px", fontWeight: "800", color: "var(--text-primary)" }}>
              {value !== undefined && value !== null ? value : "..."}
            </h3>
          </div>
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: `${color}18`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: color,
            }}
          >
            <Icon size={22} />
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", flexWrap: "wrap" }}>
          {deltaInfo ? (
            <>
              <span
                style={{
                  color: isUp ? "#10B981" : isDown ? "#EF4444" : "var(--text-secondary)",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "2px",
                  fontWeight: "700",
                }}
              >
                {isUp ? <ArrowUpRight size={15} /> : isDown ? <ArrowDownRight size={15} /> : <Minus size={14} />}
                {deltaInfo.pctLabel}
              </span>
              <span style={{ color: "var(--text-secondary)" }}>tháng này vs tháng trước</span>
            </>
          ) : (
            <span style={{ color: "var(--text-secondary)" }}>{subText}</span>
          )}
        </div>
      </div>
    );
  };

  const renderEmptyChart = (label) => (
    <div
      style={{
        height: "240px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "var(--text-secondary)",
        fontSize: "13px",
        border: "1px dashed var(--border-color)",
        borderRadius: "12px",
      }}
    >
      {label}
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "26px" }}>
      {/* HEADER SECTION */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h1 style={{ fontSize: "24px", fontWeight: "800", color: "var(--text-primary)", margin: 0 }}>
            Tổng Quan Quản Trị &amp; Thống Kê Hệ Thống
          </h1>
          <p style={{ color: "var(--text-secondary)", margin: "4px 0 0 0", fontSize: "13.5px" }}>
            Số liệu thực tế từ CSDL Auth Service &amp; Property Service về chủ trọ, cư dân thuê trọ, bài đăng và phòng trọ.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          {[3, 6].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setRangeMonths(m)}
              style={{
                padding: "8px 14px",
                borderRadius: "10px",
                border: rangeMonths === m ? "1.5px solid #3B82F6" : "1px solid var(--border-color)",
                background: rangeMonths === m ? "#3B82F6" : "var(--bg-card)",
                color: rangeMonths === m ? "#fff" : "var(--text-primary)",
                fontSize: "13px",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {m} tháng gần nhất
            </button>
          ))}
          <button
            type="button"
            onClick={loadData}
            disabled={loadingStats}
            style={{
              padding: "8px 14px",
              borderRadius: "10px",
              border: "1px solid var(--border-color)",
              background: "var(--bg-card)",
              color: "var(--text-primary)",
              fontSize: "13px",
              fontWeight: 700,
              cursor: "pointer",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <RefreshCw size={14} className={loadingStats ? "animate-spin" : ""} /> Làm mới
          </button>
        </div>
      </div>

      {/* KPI STATS CARDS */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(215px, 1fr))", gap: "16px" }}>
        <StatCard
          title="Tổng Người Dùng (USER)"
          value={stats?.totalUsers}
          icon={Users}
          deltaInfo={userDelta}
          color="#3B82F6"
        />
        <StatCard
          title="Chủ Trọ Đối Tác"
          value={stats?.totalLandlords}
          icon={Building2}
          deltaInfo={landlordDelta}
          color="#8B5CF6"
        />
        <StatCard
          title="Người Đang Thuê Trọ"
          value={stats?.activeTenants}
          icon={UserCheck}
          deltaInfo={tenantDelta}
          color="#10B981"
        />
        <StatCard
          title="Bài Viết Diễn Đàn"
          value={stats?.totalPosts}
          icon={FileText}
          deltaInfo={postDelta}
          color="#F59E0B"
        />
        <StatCard
          title="Phòng Trọ & Báo Cáo Chờ"
          value={stats?.totalRooms !== undefined ? `${stats.totalRooms}` : "..."}
          icon={stats?.pendingReports > 0 ? ShieldAlert : DoorOpen}
          subText={`${stats?.pendingReports || 0} báo cáo chờ duyệt · ${stats?.pendingLandlordRequests || 0} đơn nâng cấp`}
          color={stats?.pendingReports > 0 ? "#EF4444" : "#06B6D4"}
        />
      </div>

      {/* ROW 1: BAR CHARTS (UPGRADES & TENANTS + POST GROWTH/DECLINE) */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: "20px" }}>
        {/* Bar Chart 1: Landlord Upgrades + New Renting Tenants + New User Registrations */}
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border-color)",
            padding: "22px",
            borderRadius: "16px",
            boxShadow: "var(--shadow-soft)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "14px", gap: "10px" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "8px" }}>
                <TrendingUp size={18} style={{ color: "#8B5CF6" }} />
                Tăng trưởng Nâng cấp Chủ trọ &amp; Người thuê trọ
              </h3>
              <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "var(--text-secondary)" }}>
                So sánh số lượt nâng cấp lên Chủ trọ, người thuê vào ở mới và tài khoản USER đăng ký mỗi tháng.
              </p>
            </div>
          </div>

          <div style={{ height: "290px" }}>
            {visibleSeries.length === 0 ? (
              renderEmptyChart("Chưa có dữ liệu chuỗi thời gian")
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visibleSeries} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                  <Tooltip content={<ChartCardTooltip />} />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                  <Bar dataKey="landlordUpgrades" name="Nâng cấp Chủ trọ" fill="#8B5CF6" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="newTenantsRenting" name="Người thuê trọ mới" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="newUsers" name="Đăng ký USER mới" fill="#38BDF8" radius={[6, 6, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Insight footnote */}
          <div
            style={{
              marginTop: "12px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "rgba(139, 92, 246, 0.08)",
              border: "1px solid rgba(139, 92, 246, 0.2)",
              fontSize: "12.5px",
              color: "var(--text-secondary)",
              display: "flex",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <span>
              • Chủ trọ nâng cấp tháng này: <strong style={{ color: "#8B5CF6" }}>{landlordDelta.current}</strong> ({landlordDelta.pctLabel})
            </span>
            <span>
              • Người thuê vào ở tháng này: <strong style={{ color: "#10B981" }}>{tenantDelta.current}</strong> ({tenantDelta.pctLabel})
            </span>
          </div>
        </div>

        {/* Bar Chart 2: Forum Posts Increase vs Decrease */}
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border-color)",
            padding: "22px",
            borderRadius: "16px",
            boxShadow: "var(--shadow-soft)",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "14px", gap: "10px", flexWrap: "wrap" }}>
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: "8px" }}>
                <FileText size={18} style={{ color: "#3B82F6" }} />
                Biến động Bài viết Diễn đàn theo Tháng
              </h3>
              <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "var(--text-secondary)" }}>
                Theo dõi số lượng bài đăng cho thuê tăng lên hay giảm xuống giữa các tháng.
              </p>
            </div>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: "999px",
                fontSize: "12px",
                fontWeight: 700,
                background: postDelta.diff >= 0 ? "rgba(16, 185, 129, 0.14)" : "rgba(245, 158, 11, 0.16)",
                color: postDelta.diff >= 0 ? "#10B981" : "#F59E0B",
              }}
            >
              Tháng này: {postDelta.pctLabel}
            </span>
          </div>

          <div style={{ height: "290px" }}>
            {postsSeries.length === 0 ? (
              renderEmptyChart("Chưa có dữ liệu bài đăng")
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={postsSeries} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "var(--text-secondary)", fontSize: 12 }} />
                  <Tooltip content={<ChartCardTooltip />} />
                  <Bar dataKey="newPosts" name="Số bài viết đăng mới" radius={[8, 8, 0, 0]} maxBarSize={40}>
                    {postsSeries.map((entry, index) => (
                      <Cell key={`post-bar-${index}`} fill={entry.isDecrease ? "#F59E0B" : "#3B82F6"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div
            style={{
              marginTop: "12px",
              padding: "10px 12px",
              borderRadius: "10px",
              background: "rgba(59, 130, 246, 0.08)",
              border: "1px solid rgba(59, 130, 246, 0.2)",
              fontSize: "12.5px",
              color: "var(--text-secondary)",
              display: "flex",
              gap: "16px",
              flexWrap: "wrap",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#3B82F6", display: "inline-block" }} />
              Cột Xanh: Bài viết tăng hoặc ổn định
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <span style={{ width: "10px", height: "10px", borderRadius: "3px", background: "#F59E0B", display: "inline-block" }} />
              Cột Cam: Bài viết giảm so với tháng trước
            </span>
          </div>
        </div>
      </div>

      {/* ROW 2: THREE DONUT / PIE CHARTS WITH FULL LEGENDS */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "20px" }}>
        {/* Pie 1: Room Occupancy */}
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", padding: "22px", borderRadius: "16px", boxShadow: "var(--shadow-soft)" }}>
          <h3 style={{ margin: "0 0 4px 0", fontSize: "15.5px", fontWeight: 800, color: "var(--text-primary)" }}>
            Tỉ lệ Lấp đầy Phòng trọ
          </h3>
          <p style={{ margin: "0 0 12px 0", fontSize: "12px", color: "var(--text-secondary)" }}>
            Phân bổ trạng thái trên tổng số {stats?.totalRooms || 0} phòng hiện quản lý
          </p>

          <div style={{ height: "210px", position: "relative" }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={roomPieItems} cx="50%" cy="50%" innerRadius={62} outerRadius={88} paddingAngle={4} dataKey="value" stroke="none">
                  {roomPieItems.map((entry, idx) => (
                    <Cell key={`room-pie-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--bg-card)", borderRadius: "8px", border: "1px solid var(--border-color)" }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" }}>
              <span style={{ fontSize: "24px", fontWeight: "800", color: "var(--text-primary)" }}>{occupancyPct}%</span>
              <br />
              <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>Đã thuê</span>
            </div>
          </div>
          <PieLegendList items={roomPieItems} />
        </div>

        {/* Pie 2: Landlord Upgrade Funnel */}
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", padding: "22px", borderRadius: "16px", boxShadow: "var(--shadow-soft)" }}>
          <h3 style={{ margin: "0 0 4px 0", fontSize: "15.5px", fontWeight: 800, color: "var(--text-primary)" }}>
            Hồ sơ Nâng cấp Chủ trọ
          </h3>
          <p style={{ margin: "0 0 12px 0", fontSize: "12px", color: "var(--text-secondary)" }}>
            Tình trạng duyệt yêu cầu đăng ký Chủ trọ qua SePay &amp; thủ công
          </p>

          <div style={{ height: "210px", position: "relative" }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={upgradePieItems} cx="50%" cy="50%" innerRadius={62} outerRadius={88} paddingAngle={4} dataKey="value" stroke="none">
                  {upgradePieItems.map((entry, idx) => (
                    <Cell key={`upg-pie-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--bg-card)", borderRadius: "8px", border: "1px solid var(--border-color)" }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" }}>
              <span style={{ fontSize: "24px", fontWeight: "800", color: "#10B981" }}>
                {stats?.totalLandlords || 0}
              </span>
              <br />
              <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>Chủ trọ</span>
            </div>
          </div>
          <PieLegendList items={upgradePieItems} />
        </div>

        {/* Pie 3: Forum Post Moderation & Rental Status */}
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", padding: "22px", borderRadius: "16px", boxShadow: "var(--shadow-soft)" }}>
          <h3 style={{ margin: "0 0 4px 0", fontSize: "15.5px", fontWeight: 800, color: "var(--text-primary)" }}>
            Cơ cấu Bài đăng Diễn đàn
          </h3>
          <p style={{ margin: "0 0 12px 0", fontSize: "12px", color: "var(--text-secondary)" }}>
            Tình trạng kiểm duyệt &amp; trạng thái cho thuê của {stats?.totalPosts || 0} bài viết
          </p>

          <div style={{ height: "210px", position: "relative" }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={postPieItems} cx="50%" cy="50%" innerRadius={62} outerRadius={88} paddingAngle={3} dataKey="value" stroke="none">
                  {postPieItems.map((entry, idx) => (
                    <Cell key={`post-pie-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--bg-card)", borderRadius: "8px", border: "1px solid var(--border-color)" }} />
              </PieChart>
            </ResponsiveContainer>
            <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" }}>
              <span style={{ fontSize: "24px", fontWeight: "800", color: "#3B82F6" }}>
                {stats?.totalPosts || 0}
              </span>
              <br />
              <span style={{ fontSize: "11.5px", color: "var(--text-secondary)" }}>Bài viết</span>
            </div>
          </div>
          <PieLegendList items={postPieItems} />
        </div>
      </div>

      {/* DATA TABLE SECTION */}
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", borderRadius: "16px", padding: "24px", boxShadow: "var(--shadow-soft)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", flexWrap: "wrap", gap: "12px" }}>
          <h3 style={{ margin: 0, fontSize: "16px", color: "var(--text-primary)" }}>Tài khoản hệ thống</h3>

          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <input
              type="text"
              placeholder="Tìm kiếm user..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              style={{
                padding: "8px 16px",
                borderRadius: "8px",
                border: "1px solid var(--border-color)",
                background: "var(--bg-card)",
                color: "var(--text-primary)",
                outline: "none",
                fontSize: "14px",
                width: "240px",
              }}
            />
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value)}
              style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid var(--border-color)", outline: "none", fontSize: "14px", background: "var(--bg-card)", color: "var(--text-primary)" }}
            >
              <option value="">Tất cả vai trò</option>
              <option value="USER">USER</option>
              <option value="LANDLORD">LANDLORD</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid var(--border-color)", outline: "none", fontSize: "14px", background: "var(--bg-card)", color: "var(--text-primary)" }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
            <thead>
              <tr style={{ borderBottom: "1px solid var(--border-color)", color: "var(--text-secondary)", fontSize: "13px", textTransform: "uppercase" }}>
                <th style={{ padding: "12px 16px", fontWeight: "600" }}>Thành viên</th>
                <th style={{ padding: "12px 16px", fontWeight: "600" }}>Vai trò</th>
                <th style={{ padding: "12px 16px", fontWeight: "600" }}>Trạng thái</th>
                <th style={{ padding: "12px 16px", fontWeight: "600", textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr
                  key={u.id}
                  style={{ borderBottom: "1px solid var(--border-color)", transition: "background 0.2s" }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "var(--bg-primary)")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                >
                  <td style={{ padding: "16px", display: "flex", alignItems: "center", gap: "12px" }}>
                    <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--bg-primary)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "600", color: "var(--text-secondary)" }}>
                      {u.fullName?.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontWeight: "600", color: "var(--text-primary)", fontSize: "14px" }}>{u.fullName}</div>
                      <div style={{ color: "var(--text-secondary)", fontSize: "13px" }}>{u.email}</div>
                    </div>
                  </td>
                  <td style={{ padding: "16px" }}>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        fontWeight: "600",
                        background: u.role === "LANDLORD" ? "rgba(139, 92, 246, 0.15)" : "var(--bg-primary)",
                        color: u.role === "LANDLORD" ? "#8B5CF6" : "var(--text-secondary)",
                        border: u.role === "LANDLORD" ? "1px solid rgba(139, 92, 246, 0.3)" : "1px solid var(--border-color)",
                      }}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td style={{ padding: "16px" }}>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        fontWeight: "600",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        background: u.status === "ACTIVE" ? "#DCFCE7" : "#FEE2E2",
                        color: u.status === "ACTIVE" ? "#166534" : "#991B1B",
                      }}
                    >
                      {u.status === "ACTIVE" ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                      {u.status}
                    </span>
                  </td>
                  <td style={{ padding: "16px", textAlign: "right" }}>
                    {u.role !== "ADMIN" && (
                      <button
                        onClick={() => handleToggleStatus(u.id, u.status)}
                        style={{
                          background: "none",
                          border: "none",
                          color: u.status === "ACTIVE" ? "#EF4444" : "#10B981",
                          cursor: "pointer",
                          padding: "6px",
                          borderRadius: "6px",
                          transition: "background 0.2s",
                        }}
                        title={u.status === "ACTIVE" ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                      >
                        <Ban size={18} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan="4" style={{ textAlign: "center", padding: "40px", color: "#64748B" }}>
                    Không tìm thấy dữ liệu.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
