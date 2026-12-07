import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  TextInput,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { authApi, notificationApi } from '../../api';
import { getApiBaseUrl } from '../../constants/config';
import { updateClientBaseUrl } from '../../api/client';
import CustomButton from '../../components/CustomButton';
import { COLORS, SIZES, SHADOWS } from '../../constants/theme';

export const ProfileScreen = ({ navigation }) => {
  const { user, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  // Modal đổi mật khẩu
  const [pwModal, setPwModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Modal cấu hình Server API
  const [serverModal, setServerModal] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());

  useFocusEffect(
    useCallback(() => {
      setServerUrl(getApiBaseUrl());
      notificationApi
        .getUnreadCount()
        .then((res) => {
          const count = res?.data?.count ?? res?.count ?? 0;
          setUnreadCount(Number(count) || 0);
        })
        .catch(() => {});
    }, [])
  );

  const handleLogout = () => {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất khỏi ứng dụng không?', [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Đăng Xuất',
        style: 'destructive',
        onPress: () => logout(),
      },
    ]);
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập mật khẩu hiện tại và mật khẩu mới.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Mật khẩu yếu', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      return;
    }
    try {
      setSavingPw(true);
      await authApi.changePassword({ currentPassword, newPassword });
      Alert.alert('Thành công', 'Đã đổi mật khẩu thành công!');
      setPwModal(false);
      setCurrentPassword('');
      setNewPassword('');
    } catch (e) {
      Alert.alert('Không thể đổi mật khẩu', e?.message || 'Mật khẩu hiện tại không đúng.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleSaveServerUrl = async () => {
    const resolved = await updateClientBaseUrl(serverUrl);
    setServerUrl(resolved);
    setServerModal(false);
    Alert.alert('Đã cập nhật Server API', `Đang kết nối tới:\n${resolved}`);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {(user?.fullName || user?.email || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.name}>{user?.fullName || 'Người dùng Roomily'}</Text>
        <Text style={styles.email}>{user?.email || 'user@roomily.vn'}</Text>
        {!!user?.phoneNumber && <Text style={styles.phone}>📞 {user.phoneNumber}</Text>}
        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>{user?.role || 'USER'}</Text>
        </View>
      </View>

      <View style={styles.menuSection}>
        <Text style={styles.sectionTitle}>Tiện ích Cư dân</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('MyContracts')}
        >
          <Text style={styles.menuIcon}>📑</Text>
          <Text style={styles.menuLabel}>Hợp đồng & Trọ của tôi</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('MyBills')}
        >
          <Text style={styles.menuIcon}>🧾</Text>
          <Text style={styles.menuLabel}>Hóa đơn & Thanh toán QR</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('MaintenanceTickets')}
        >
          <Text style={styles.menuIcon}>🔧</Text>
          <Text style={styles.menuLabel}>Báo hỏng & Bảo trì phòng</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Text style={styles.menuIcon}>🔔</Text>
          <Text style={styles.menuLabel}>Thông báo hệ thống</Text>
          {unreadCount > 0 && (
            <View style={styles.badgeCount}>
              <Text style={styles.badgeCountText}>{unreadCount}</Text>
            </View>
          )}
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.menuSection}>
        <Text style={styles.sectionTitle}>Bảo mật & Kết nối</Text>

        <TouchableOpacity style={styles.menuItem} onPress={() => setPwModal(true)}>
          <Text style={styles.menuIcon}>🔒</Text>
          <Text style={styles.menuLabel}>Đổi mật khẩu</Text>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem} onPress={() => setServerModal(true)}>
          <Text style={styles.menuIcon}>🌐</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.menuLabel}>Địa chỉ Server API</Text>
            <Text style={styles.menuSub} numberOfLines={1}>
              {getApiBaseUrl()}
            </Text>
          </View>
          <Text style={styles.menuChevron}>›</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.menuSection}>
        <Text style={styles.sectionTitle}>Thông tin ứng dụng</Text>
        <View style={styles.menuItem}>
          <Text style={styles.menuIcon}>📱</Text>
          <Text style={styles.menuLabel}>Phiên bản Mobile</Text>
          <Text style={styles.menuValue}>1.0.0 (Demo)</Text>
        </View>
        <View style={styles.menuItem}>
          <Text style={styles.menuIcon}>🏢</Text>
          <Text style={styles.menuLabel}>Nhóm phát triển</Text>
          <Text style={styles.menuValue}>Hảo - Huy - Hùng - Hoàng</Text>
        </View>
      </View>

      <View style={styles.logoutContainer}>
        <CustomButton title="Đăng Xuất Tài Khoản" variant="outline" onPress={handleLogout} />
      </View>

      {/* Modal Đổi mật khẩu */}
      <Modal
        visible={pwModal}
        transparent
        animationType="fade"
        onRequestClose={() => setPwModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Đổi Mật Khẩu</Text>
              <TouchableOpacity onPress={() => setPwModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              placeholder="Mật khẩu hiện tại"
              secureTextEntry
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
            <TextInput
              style={styles.input}
              placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
              secureTextEntry
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <CustomButton title="Cập Nhật Mật Khẩu" onPress={handleChangePassword} loading={savingPw} />
          </View>
        </View>
      </Modal>

      {/* Modal Cấu hình Server API */}
      <Modal
        visible={serverModal}
        transparent
        animationType="fade"
        onRequestClose={() => setServerModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Cấu hình Backend API URL</Text>
              <TouchableOpacity onPress={() => setServerModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </TouchableOpacity>
            </View>
            <Text style={styles.modalHint}>
              Dán link Cloudflare Tunnel (https://...trycloudflare.com/api/v1) hoặc IP LAN máy chủ
              để test trên điện thoại thật:
            </Text>
            <TextInput
              style={styles.input}
              value={serverUrl}
              onChangeText={setServerUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.x:8080/api/v1"
            />
            <CustomButton title="Lưu Địa Chỉ API" onPress={handleSaveServerUrl} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  profileCard: {
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    paddingVertical: 26,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    ...SHADOWS.sm,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: { fontSize: 28, fontWeight: '700', color: COLORS.primary },
  name: { fontSize: SIZES.lg, fontWeight: '700', color: COLORS.text },
  email: { fontSize: SIZES.sm, color: COLORS.textMuted, marginTop: 2 },
  phone: { fontSize: SIZES.xs, color: COLORS.textMuted, marginTop: 3 },
  roleBadge: {
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: SIZES.radiusFull,
    marginTop: 8,
  },
  roleText: { fontSize: SIZES.xs, color: COLORS.primary, fontWeight: '700' },
  menuSection: {
    backgroundColor: COLORS.cardBg,
    marginTop: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: {
    fontSize: SIZES.xs,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    marginTop: 14,
    marginBottom: 6,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.background,
  },
  menuIcon: { fontSize: 18, marginRight: 12 },
  menuLabel: { flex: 1, fontSize: SIZES.md, color: COLORS.text, fontWeight: '500' },
  menuSub: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  menuValue: { fontSize: SIZES.sm, color: COLORS.textMuted },
  menuChevron: { fontSize: 20, color: COLORS.textLight, marginLeft: 8 },
  badgeCount: {
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  badgeCountText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  logoutContainer: { padding: 20, marginBottom: 24 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  modalHint: { fontSize: 12, color: COLORS.textMuted, marginBottom: 10, lineHeight: 18 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 12,
  },
});

export default ProfileScreen;
