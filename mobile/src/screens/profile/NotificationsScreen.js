import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { notificationApi } from '../../api';

export default function NotificationsScreen({ navigation }) {
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await notificationApi.getMyNotifications();
      const data = res?.data || res || [];
      setNotifications(Array.isArray(data) ? data : []);
    } catch (e) {
      console.log('[Notifications] Lỗi tải thông báo:', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications();
    }, [fetchNotifications])
  );

  const handleMarkAsRead = async (item) => {
    if (item.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
    );
    try {
      await notificationApi.markAsRead(item.id);
    } catch {
      // silent
    }
  };

  const handleMarkAllRead = async () => {
    const unreadItems = notifications.filter((n) => !n.isRead);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await Promise.allSettled(unreadItems.map((n) => notificationApi.markAsRead(n.id)));
  };

  const filteredList = notifications.filter((item) => {
    if (filter === 'UNREAD') return !item.isRead;
    if (filter === 'CONTRACT') return item.type?.includes('RENTAL') || item.type?.includes('JOIN');
    if (filter === 'BILL') return item.type?.includes('BILL') || item.type?.includes('PAYMENT');
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const renderIcon = (type) => {
    switch (type) {
      case 'RENTAL_APPROVED':
      case 'JOIN_APPROVED':
        return { name: 'document-text', color: '#10B981', bg: '#ECFDF5' };
      case 'BILL_CREATED':
        return { name: 'receipt', color: '#F59E0B', bg: '#FEF3C7' };
      case 'PAYMENT_SUCCESS':
        return { name: 'card', color: '#6366F1', bg: '#EEF2FF' };
      case 'MAINTENANCE_UPDATE':
        return { name: 'construct', color: '#3B82F6', bg: '#EFF6FF' };
      default:
        return { name: 'notifications', color: '#6366F1', bg: '#EEF2FF' };
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color="#1E293B" />
        </TouchableOpacity>
        <View style={styles.headerTitleBox}>
          <Text style={styles.headerTitle}>Thông báo hệ thống</Text>
          {unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>
        <TouchableOpacity style={styles.markAllBtn} onPress={handleMarkAllRead}>
          <Text style={styles.markAllText}>Đã đọc hết</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.filterBar}>
        {[
          { key: 'ALL', label: 'Tất cả' },
          { key: 'UNREAD', label: `Chưa đọc (${unreadCount})` },
          { key: 'CONTRACT', label: 'Hợp đồng' },
          { key: 'BILL', label: 'Hóa đơn' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.filterChip, filter === tab.key && styles.filterChipActive]}
            onPress={() => setFilter(tab.key)}
          >
            <Text
              style={[
                styles.filterChipText,
                filter === tab.key && styles.filterChipTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#4F46E5" />
        </View>
      ) : (
        <FlatList
          data={filteredList}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchNotifications();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="mail-open-outline" size={54} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>Chưa có thông báo nào</Text>
              <Text style={styles.emptySub}>
                Các cập nhật mới nhất về phòng trọ và hóa đơn sẽ xuất hiện ở đây.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const icon = renderIcon(item.type);
            return (
              <TouchableOpacity
                style={[styles.notifyCard, !item.isRead && styles.notifyCardUnread]}
                onPress={() => handleMarkAsRead(item)}
                activeOpacity={0.7}
              >
                <View style={[styles.iconBox, { backgroundColor: icon.bg }]}>
                  <Ionicons name={icon.name} size={22} color={icon.color} />
                </View>

                <View style={styles.notifyBody}>
                  <View style={styles.notifyTopRow}>
                    <Text style={[styles.notifyTitle, !item.isRead && styles.notifyTitleBold]}>
                      {item.title}
                    </Text>
                    {!item.isRead && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={styles.notifyContent} numberOfLines={3}>
                    {item.content || item.message}
                  </Text>
                  <Text style={styles.notifyTime}>
                    {item.createdAt ? String(item.createdAt).replace('T', ' ').slice(0, 16) : 'Gần đây'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBox: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#1E293B' },
  unreadBadge: {
    backgroundColor: '#EF4444',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  unreadBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  markAllBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  markAllText: { color: '#4F46E5', fontSize: 12, fontWeight: '700' },
  filterBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
  },
  filterChipActive: { backgroundColor: '#EEF2FF' },
  filterChipText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  filterChipTextActive: { color: '#4F46E5', fontWeight: '700' },
  listContent: { padding: 14, paddingBottom: 30 },
  emptyContainer: { alignItems: 'center', marginTop: 70, paddingHorizontal: 28 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginTop: 12 },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 6 },
  notifyCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  notifyCardUnread: { backgroundColor: '#F5F3FF', borderColor: '#C7D2FE' },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  notifyBody: { flex: 1 },
  notifyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  notifyTitle: { fontSize: 14, fontWeight: '600', color: '#1E293B', flex: 1 },
  notifyTitleBold: { fontWeight: '800' },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4F46E5', marginLeft: 8 },
  notifyContent: { fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 18 },
  notifyTime: { fontSize: 11, color: '#94A3B8', marginTop: 6 },
});
