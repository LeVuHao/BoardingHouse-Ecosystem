import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { forumApi, unwrapApiData } from "../api/apiClient";
import { MessageCircle, Clock, MapPin, Users, Heart, Share2, Sparkles, Plus, Flag } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import WishlistButton from "../components/WishlistButton";
import ReportModal from "../components/ReportModal";
const timeAgo = (dateStr) => {
  if (!dateStr) return "";
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} ngày trước`;
  return new Date(dateStr).toLocaleDateString("vi-VN");
};

const ForumFeed = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("ALL"); // ALL, ROOMMATE, AVAILABLE
  const [reportingPost, setReportingPost] = useState(null);

  useEffect(() => {
    fetchFeed();
  }, []);

  const fetchFeed = async () => {
    setLoading(true);
    try {
      const res = await forumApi.getAllPosts({ page: 0, size: 50, sort: "createdAt,desc" });
      const payload = unwrapApiData(res);
      const data = Array.isArray(payload) ? payload : payload?.content || [];
      setPosts(data);
    } catch (err) {
      toast.error("Không thể tải bảng tin diễn đàn");
    } finally {
      setLoading(false);
    }
  };

  const getAvailabilityRank = (post) => {
    if (!post.isRented) return 0;
    if (post.roommateNeeded) return 1;
    return 2;
  };

  const filteredPosts = posts
    .filter(post => {
      if (filter === "ROOMMATE") return post.roommateNeeded;
      if (filter === "AVAILABLE") return !post.isRented;
      return true;
    })
    .sort((a, b) => {
      const rankDiff = getAvailabilityRank(a) - getAvailabilityRank(b);
      if (rankDiff !== 0) return rankDiff;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

  return (

    <div className="page-shell" style={{ background: "var(--bg-primary)", minHeight: "100vh", paddingTop: "24px" }}>

      <div className="wrap" style={{ display: "grid", gridTemplateColumns: "280px 1fr 300px", gap: "24px", maxWidth: "1200px" }}>
        
        {/* Sidebar Left: Menu */}
        <div style={{ position: "sticky", top: "80px", height: "fit-content" }}>

          <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", padding: "16px", borderRadius: "16px", boxShadow: "var(--shadow-sm)" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "700", marginBottom: "16px", display: "flex", alignItems: "center", gap: "8px", color: "var(--ink)" }}>

              <Sparkles size={18} color="var(--primary)" /> Diễn Đàn Trọ
            </h3>
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
              <li>
                <button 
                  onClick={() => setFilter("ALL")} 
                  style={{ width: "100%", textAlign: "left", padding: "10px 14px", borderRadius: "8px", background: filter === "ALL" ? "var(--primary-light)" : "transparent", color: filter === "ALL" ? "var(--primary)" : "var(--ink)", fontWeight: filter === "ALL" ? "600" : "500", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}
                >
                  <MessageCircle size={18} /> Tất cả bài đăng
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setFilter("AVAILABLE")} 
                  style={{ width: "100%", textAlign: "left", padding: "10px 14px", borderRadius: "8px", background: filter === "AVAILABLE" ? "var(--primary-light)" : "transparent", color: filter === "AVAILABLE" ? "var(--primary)" : "var(--ink)", fontWeight: filter === "AVAILABLE" ? "600" : "500", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}
                >
                  <MapPin size={18} /> Phòng trống mới
                </button>
              </li>
              <li>
                <button 
                  onClick={() => setFilter("ROOMMATE")} 

                  style={{ width: "100%", textAlign: "left", padding: "10px 14px", borderRadius: "8px", background: filter === "ROOMMATE" ? "rgba(245, 158, 11, 0.15)" : "transparent", color: filter === "ROOMMATE" ? "var(--accent)" : "var(--ink)", fontWeight: filter === "ROOMMATE" ? "600" : "500", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "10px" }}

                >
                  <Users size={18} /> Tìm bạn ở ghép
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Center: Feed */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px", paddingBottom: "60px" }}>
          {/* Create Post Box */}
          {user?.role === "LANDLORD" && (

             <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", padding: "20px", borderRadius: "16px", boxShadow: "var(--shadow-sm)", display: "flex", gap: "16px", alignItems: "center" }}>

                <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "var(--primary)", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold" }}>
                  {(user?.fullName || "L")[0].toUpperCase()}
                </div>
                <button 
                  onClick={() => navigate("/forum/create")}

                  style={{ flex: 1, textAlign: "left", padding: "12px 20px", borderRadius: "30px", background: "var(--bg-primary)", border: "1px solid var(--border-color)", color: "var(--text-secondary)", cursor: "pointer", fontSize: "15px" }}

                >
                  Bạn đang có phòng trống cần cho thuê?
                </button>
             </div>
          )}

          {/* Posts List */}
          {loading ? (
             <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
               {[1, 2, 3].map(i => (
                 <div key={i} className="skeleton-shimmer" style={{ height: "300px", borderRadius: "16px" }}></div>
               ))}
             </div>
          ) : filteredPosts.length === 0 ? (

             <div style={{ textAlign: "center", padding: "40px", background: "var(--bg-card)", border: "1px solid var(--border-color)", borderRadius: "16px" }}>
               <MessageCircle size={48} color="var(--text-muted)" style={{ marginBottom: "16px" }} />

               <h3 style={{ margin: 0, color: "var(--ink)" }}>Chưa có bài đăng nào</h3>
               <p style={{ color: "var(--text-muted)", marginTop: "8px" }}>Hãy là người đầu tiên đăng bài trong mục này.</p>
             </div>
          ) : (
            <AnimatePresence>
              {filteredPosts.map(post => (
                <motion.div 
                  key={post.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="feed-post-card"

                  style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", borderRadius: "16px", boxShadow: "var(--shadow-sm)", overflow: "hidden" }}

                >
                  {/* Header */}
                  <div style={{ padding: "16px 20px", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                      <div style={{ width: "48px", height: "48px", borderRadius: "50%", background: "linear-gradient(135deg, #6366f1, #a855f7)", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px", fontWeight: "bold" }}>
                        {(post.landlordName || "C")[0].toUpperCase()}
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: "16px", fontWeight: "600", color: "var(--ink)" }}>
                          {post.landlordName || "Chủ trọ"}
                        </h4>
                        <div style={{ fontSize: "13px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                          <Clock size={12} /> {timeAgo(post.createdAt)}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {post.isRented ? (
                        <span style={{ background: "rgba(239, 68, 68, 0.14)", color: "#f87171", border: "1px solid rgba(239, 68, 68, 0.3)", padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "600", display: "flex", alignItems: "center", gap: "4px" }}>
                          🔒 Đã có người thuê
                        </span>
                      ) : (
                        <span style={{ background: "rgba(16, 185, 129, 0.14)", color: "#10b981", border: "1px solid rgba(16, 185, 129, 0.3)", padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "600", display: "flex", alignItems: "center", gap: "4px" }}>
                          🟢 Còn trống
                        </span>
                      )}
                      {post.roommateNeeded && (
                        <span style={{ background: "rgba(245, 158, 11, 0.15)", color: "var(--accent)", border: "1px solid rgba(245, 158, 11, 0.3)", padding: "4px 10px", borderRadius: "20px", fontSize: "12px", fontWeight: "600", display: "flex", alignItems: "center", gap: "4px" }}>
                          <Users size={12} /> Tìm ở ghép
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body Text */}
                  <div style={{ padding: "0 20px 16px" }}>
                    <Link to={`/rooms/${post.id}`} style={{ textDecoration: "none" }}>
                      <h3 style={{ margin: "0 0 8px 0", fontSize: "18px", color: "var(--ink)", lineHeight: "1.4" }}>
                        {post.title}
                      </h3>
                    </Link>

                    <p style={{ margin: "0 0 12px 0", color: "var(--text-secondary)", fontSize: "15px", lineHeight: "1.5" }}>

                      {post.description && post.description.length > 200 ? post.description.substring(0, 200) + '...' : post.description}
                    </p>
                    
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "12px" }}>

                      <span style={{ background: "var(--bg-primary)", border: "1px solid var(--border-color)", padding: "6px 12px", borderRadius: "8px", fontSize: "13px", fontWeight: "600", color: "var(--primary)" }}>
                        💰 {Number(post.price).toLocaleString("vi-VN")} đ/tháng
                      </span>
                      <span style={{ background: "var(--bg-primary)", border: "1px solid var(--border-color)", padding: "6px 12px", borderRadius: "8px", fontSize: "13px", color: "var(--text-secondary)" }}>

                        📍 {post.district}, {post.city}
                      </span>
                    </div>
                  </div>

                  {/* Images */}
                  {(post.images || post.imageUrls) && (post.images || post.imageUrls).length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2px" }}>
                      {(post.images || post.imageUrls).slice(0, 2).map((img, idx) => (

                        <div key={idx} style={{ height: "200px", background: "var(--bg-primary)" }}>

                          <img src={img} alt="Room" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Actions */}

                  <div style={{ padding: "12px 20px", borderTop: "1px solid var(--border-color)", display: "flex", gap: "24px", flexWrap: "wrap", alignItems: "center" }}>
                    <WishlistButton post={post} />
                    <Link to={`/rooms/${post.id}`} style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", fontWeight: "500", fontSize: "14px" }}>
                      <MessageCircle size={18} /> Bình luận / Nhắn tin
                    </Link>
                    <button style={{ background: "transparent", border: "none", display: "flex", alignItems: "center", gap: "8px", color: "var(--text-secondary)", fontWeight: "500", cursor: "pointer", fontSize: "14px" }}>

                      <Share2 size={18} /> Chia sẻ
                    </button>
                    {(!user || Number(user.id) !== Number(post.landlordId)) && (
                      <button
                        type="button"
                        onClick={() => setReportingPost(post)}
                        style={{
                          marginLeft: "auto",
                          background: "rgba(239, 68, 68, 0.08)",
                          border: "1px solid rgba(239, 68, 68, 0.25)",
                          borderRadius: "8px",
                          padding: "5px 11px",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          color: "#ef4444",
                          fontWeight: 600,
                          cursor: "pointer",
                          fontSize: "13px",
                        }}
                      >
                        <Flag size={14} /> Báo cáo
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          )}
        </div>

        {/* Sidebar Right: Widget */}
        <div style={{ position: "sticky", top: "80px", height: "fit-content" }}>

          <div style={{ background: "var(--bg-card)", border: "1px solid var(--border-color)", padding: "20px", borderRadius: "16px", boxShadow: "var(--shadow-sm)" }}>
            <h4 style={{ margin: "0 0 16px 0", fontSize: "15px", fontWeight: "700", color: "var(--ink)" }}>Nổi bật hôm nay</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                 <div style={{ width: "60px", height: "60px", borderRadius: "8px", background: "var(--bg-primary)", overflow: "hidden" }}>

                    <img src="https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=200" alt="Trending" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                 </div>
                 <div>
                   <h5 style={{ margin: "0 0 4px 0", fontSize: "13px", fontWeight: "600", color: "var(--ink)", lineHeight: "1.4" }}>Phòng trọ cao cấp Bình Thạnh</h5>
                   <p style={{ margin: 0, fontSize: "12px", color: "var(--primary)", fontWeight: "600" }}>3.500.000đ</p>
                 </div>
              </div>
              <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>

                 <div style={{ width: "60px", height: "60px", borderRadius: "8px", background: "var(--bg-primary)", overflow: "hidden" }}>

                    <img src="https://images.unsplash.com/photo-1502672260266-1c1e525044c7?w=200" alt="Trending" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                 </div>
                 <div>
                   <h5 style={{ margin: "0 0 4px 0", fontSize: "13px", fontWeight: "600", color: "var(--ink)", lineHeight: "1.4" }}>Chung cư mini Thủ Đức giá rẻ</h5>
                   <p style={{ margin: 0, fontSize: "12px", color: "var(--primary)", fontWeight: "600" }}>4.200.000đ</p>
                 </div>
              </div>
            </div>
            <button className="btn btn-outline" style={{ width: "100%", marginTop: "16px", padding: "8px", fontSize: "13px" }}>
              Xem thêm
            </button>
          </div>
        </div>
      </div>
      {reportingPost && (
        <ReportModal
          isOpen={Boolean(reportingPost)}
          onClose={() => setReportingPost(null)}
          targetType="FORUM_POST"
          targetId={reportingPost.id}
          targetTitle={reportingPost.title}
        />
      )}
    </div>
  );
};

export default ForumFeed;
