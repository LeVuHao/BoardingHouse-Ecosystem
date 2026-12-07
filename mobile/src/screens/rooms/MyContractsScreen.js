import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { propertyApi, billingApi } from '../../api';
import { formatVnd } from '../../components/RoomCard';
import { COLORS } from '../../constants/theme';

const FALLBACK_IMG =
  'https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?w=600';

export default function MyContractsScreen({ navigation }) {
  const [contracts, setContracts] = useState([]);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchContracts = useCallback(async () => {
    try {
      const [cRes, bRes] = await Promise.allSettled([
        propertyApi.getMyContracts(),
        billingApi.getMyBills(),
      ]);
      if (cRes.status === 'fulfilled') {
        const list = cRes.value?.data || cRes.value || [];
        setContracts(Array.isArray(list) ? list : []);
      }
      if (bRes.status === 'fulfilled') {
        const bList = bRes.value?.data || bRes.value || [];
        setBills(Array.isArray(bList) ? bList : []);
      }
    } catch (e) {
      console.log('[MyContracts] Lỗi tải hợp đồng:', e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchContracts();
    }, [fetchContracts])
  );

  const openZalo = (phone) => {
    if (!phone) return Alert.alert('Thông báo', 'Chủ trọ chưa cập nhật số điện thoại');
    const cleanPhone = String(phone).replace(/[^0-9]/g, '');
    Linking.openURL(`https://zalo.me/${cleanPhone}`).catch(() =>
      Alert.alert('Không mở được Zalo', `Số điện thoại chủ trọ: ${phone}`)
    );
  };

  const openCall = (phone) => {
    if (!phone) return Alert.alert('Thông báo', 'Chủ trọ chưa cập nhật số điện thoại');
    Linking.openURL(`tel:${phone}`).catch(() =>
      Alert.alert('Gọi chủ nhà', `Số điện thoại: ${phone}`)
    );
  };

  const renderStatusBadge = (status) => {
    if (status === 'ACTIVE') {
      return (
        <View style={[styles.badge, styles.badgeActive]}>
          <Text style={styles.badgeActiveText}>✓ ĐANG THUÊ</Text>
        </View>
      );
    }
    if (status === 'PENDING') {
      return (
        <View style={[styles.badge, styles.badgePending]}>
          <Text style={styles.badgePendingText}>⏳ CHỜ DUYỆT</Text>
        </View>
      );
    }
    return (
      <View style={[styles.badge, styles.badgeExpired]}>
        <Text style={styles.badgeExpiredText}>{status || 'ĐÃ KẾT THÚC'}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        {navigation.canGoBack() ? (
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#1E293B" />
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
        <Text style={styles.headerTitle}>Trọ Của Tôi 🏠</Text>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.navigate('MaintenanceTickets')}
        >
          <Ionicons name="construct-outline" size={18} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Đang tải hợp đồng của bạn...</Text>
        </View>
      ) : (
        <FlatList
          data={contracts}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchContracts();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={{ fontSize: 44, marginBottom: 10 }}>🔑</Text>
              <Text style={styles.emptyTitle}>Bạn chưa có hợp đồng thuê phòng</Text>
              <Text style={styles.emptySub}>
                Hãy vào tab Khám phá để tìm phòng và gửi yêu cầu thuê trọ nhé!
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const firstImg = item.images?.[0];
            const imageUri =
              (typeof firstImg === 'string' ? firstImg : firstImg?.imageUrl) || FALLBACK_IMG;
            const roomTitle = item.propertyTitle
              ? `${item.propertyTitle}${item.roomNumber ? ` · Phòng ${item.roomNumber}` : ''}`
              : `Phòng ${item.roomNumber || item.roomId}`;
            const fullAddress =
              [item.address, item.district, item.city].filter(Boolean).join(', ') ||
              'TP. Hồ Chí Minh';

            // Lấy hóa đơn gần nhất của hợp đồng này từ Billing Service
            const relatedBills = bills.filter(
              (b) => b.contractId === item.id || b.roomId === item.roomId
            );
            const latestBill = relatedBills[0];

            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Image source={{ uri: imageUri }} style={styles.roomImage} resizeMode="cover" />
                  <View style={styles.headerInfo}>
                    {renderStatusBadge(item.status)}
                    <Text style={styles.roomTitle} numberOfLines={2}>
                      {roomTitle}
                    </Text>
                    <Text style={styles.rentText}>{formatVnd(item.rentalPrice)}/tháng</Text>
                  </View>
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.infoRow}>
                    <Ionicons name="location-outline" size={15} color="#6366F1" />
                    <Text style={styles.infoText} numberOfLines={2}>
                      {fullAddress}
                    </Text>
                  </View>

                  <View style={styles.datesRow}>
                    <View style={styles.dateCol}>
                      <Text style={styles.dateLabel}>Ngày bắt đầu</Text>
                      <Text style={styles.dateVal}>{item.startDate || 'Chưa cập nhật'}</Text>
                    </View>
                    <View style={styles.dateCol}>
                      <Text style={styles.dateLabel}>Tiền cọc</Text>
                      <Text style={styles.dateVal}>{formatVnd(item.depositAmount)}</Text>
                    </View>
                  </View>

                  <View style={styles.landlordRow}>
                    <View style={styles.landlordMeta}>
                      <Ionicons name="person-circle" size={24} color="#64748B" />
                      <Text style={styles.landlordName}>
                        {item.landlordName || 'Chủ nhà trọ'}
                        {item.landlordPhone ? ` (${item.landlordPhone})` : ''}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.contactActions}>
                    <TouchableOpacity
                      style={styles.callIconBtn}
                      onPress={() => openCall(item.landlordPhone)}
                    >
                      <Ionicons name="call" size={14} color="#059669" />
                      <Text style={styles.callBtnText}>Gọi điện</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.zaloBtn}
                      onPress={() => openZalo(item.landlordPhone)}
                    >
                      <Ionicons name="chatbubble-ellipses" size={14} color="#0284C7" />
                      <Text style={styles.zaloBtnText}>Nhắn Zalo</Text>
                    </TouchableOpacity>
                  </View>

                  {latestBill && (
                    <View style={styles.billBox}>
                      <View style={styles.billHeader}>
                        <Text style={styles.billMonth}>
                          Hóa đơn kỳ {latestBill.monthYear || 'gần nhất'}
                        </Text>
                        <Text
                          style={
                            latestBill.status === 'PAID' ? styles.billPaid : styles.billUnpaid
                          }
                        >
                          {latestBill.status === 'PAID'
                            ? '✓ ĐÃ THANH TOÁN'
                            : '⏳ CHƯA THANH TOÁN'}
                        </Text>
                      </View>
                      <View style={styles.billBottomRow}>
                        <Text style={styles.billAmount}>{formatVnd(latestBill.totalAmount)}</Text>
                        <TouchableOpacity
                          style={styles.btnPayQr}
                          onPress={() => navigation.navigate('MyBills', { billId: latestBill.id })}
                        >
                          <Ionicons name="qr-code" size={14} color="#FFFFFF" />
                          <Text style={styles.btnPayQrText}>
                            {latestBill.status === 'PAID' ? 'Xem hóa đơn' : 'Thanh toán QR'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              </View>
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
  loadingText: { marginTop: 10, color: '#64748B' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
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
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#1E293B' },
  listContent: { padding: 16, paddingBottom: 32 },
  emptyBox: { alignItems: 'center', marginTop: 70, paddingHorizontal: 28 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#1E293B', textAlign: 'center' },
  emptySub: { fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    padding: 12,
    gap: 12,
    backgroundColor: '#FAFAFA',
    borderBottomWidth: 1,
    borderColor: '#F1F5F9',
  },
  roomImage: { width: 90, height: 90, borderRadius: 10 },
  headerInfo: { flex: 1, justifyContent: 'center' },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 6,
  },
  badgeActive: { backgroundColor: '#ECFDF5' },
  badgeActiveText: { color: '#059669', fontSize: 11, fontWeight: '700' },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgePendingText: { color: '#D97706', fontSize: 11, fontWeight: '700' },
  badgeExpired: { backgroundColor: '#F1F5F9' },
  badgeExpiredText: { color: '#64748B', fontSize: 11, fontWeight: '600' },
  roomTitle: { fontSize: 14, fontWeight: '700', color: '#1E293B', lineHeight: 19 },
  rentText: { fontSize: 15, fontWeight: '800', color: '#EF4444', marginTop: 4 },
  cardBody: { padding: 14 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 10 },
  infoText: { fontSize: 13, color: '#475569', flex: 1 },
  datesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  dateCol: { alignItems: 'flex-start' },
  dateLabel: { fontSize: 11, color: '#64748B', marginBottom: 2 },
  dateVal: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  landlordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  landlordMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  landlordName: { fontSize: 13, fontWeight: '600', color: '#334155' },
  contactActions: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  callIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  callBtnText: { fontSize: 12, color: '#059669', fontWeight: '700' },
  zaloBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  zaloBtnText: { fontSize: 12, color: '#0284C7', fontWeight: '700' },
  billBox: {
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#C7D2FE',
  },
  billHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  billMonth: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  billPaid: { fontSize: 11, fontWeight: '700', color: '#059669' },
  billUnpaid: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  billBottomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  billAmount: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  btnPayQr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  btnPayQrText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
