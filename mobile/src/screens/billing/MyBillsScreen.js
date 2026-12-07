import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  Image,
  ScrollView,
  Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { billingApi, propertyApi } from '../../api';
import { formatVnd } from '../../components/RoomCard';
import { COLORS, SIZES, SHADOWS } from '../../constants/theme';

const formatFee = (val, freeLabel = '0 ₫') => {
  if (val == null || Number(val) === 0) return freeLabel;
  return formatVnd(val);
};

export const MyBillsScreen = () => {
  const [bills, setBills] = useState([]);
  const [contractsById, setContractsById] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [qrModal, setQrModal] = useState(null);
  const [loadingQrId, setLoadingQrId] = useState(null);

  const fetchBills = useCallback(async () => {
    try {
      const [bRes, cRes] = await Promise.allSettled([
        billingApi.getMyBills(),
        propertyApi.getMyContracts(),
      ]);
      if (bRes.status === 'fulfilled') {
        const list = bRes.value?.data || bRes.value || [];
        setBills(Array.isArray(list) ? list : []);
      }
      if (cRes.status === 'fulfilled') {
        const cList = cRes.value?.data || cRes.value || [];
        const map = {};
        if (Array.isArray(cList)) {
          cList.forEach((c) => {
            map[c.id] = c;
          });
        }
        setContractsById(map);
      }
    } catch (error) {
      console.error('Lỗi tải hóa đơn:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchBills();
    }, [fetchBills])
  );

  const handleOpenPayment = async (bill) => {
    const contract = contractsById[bill.contractId];
    // Nếu chủ trọ đã tự tải lên ảnh QR cá nhân hoặc đã điền thông tin ngân hàng trong hóa đơn
    if (bill.qrImageUrl || bill.bankAccount) {
      setQrModal({
        billId: bill.id,
        monthYear: bill.monthYear,
        amount: bill.totalAmount,
        qrImageUrl: bill.qrImageUrl,
        bankName: bill.bankName,
        bankAccount: bill.bankAccount,
        accountHolder: bill.bankOwner,
        paymentCode: `BILL-${bill.id}`,
        note: bill.note,
        landlordPhone: contract?.landlordPhone,
        isCustomQr: Boolean(bill.qrImageUrl),
      });
      return;
    }

    try {
      setLoadingQrId(bill.id);
      const res = await billingApi.getBillPaymentQr(bill.id);
      const qrData = res?.data || res;
      setQrModal({
        ...qrData,
        note: bill.note,
        landlordPhone: contract?.landlordPhone,
        isCustomQr: false,
      });
    } catch (error) {
      Alert.alert(
        'Thông báo thanh toán',
        error?.message || 'Chưa lấy được mã VietQR. Vui lòng liên hệ chủ trọ.'
      );
    } finally {
      setLoadingQrId(null);
    }
  };

  const handleOpenZalo = (phone) => {
    if (!phone) {
      Alert.alert('Thông báo', 'Chủ trọ chưa cập nhật số điện thoại trên hợp đồng.');
      return;
    }
    const clean = String(phone).replace(/[^0-9]/g, '');
    Linking.openURL(`https://zalo.me/${clean}`).catch(() =>
      Alert.alert('Liên hệ Zalo chủ trọ', `Số Zalo chủ trọ: ${phone}`)
    );
  };

  const renderItem = ({ item }) => {
    const isPaid = item.status === 'PAID';
    const contract = contractsById[item.contractId];
    const roomLabel = contract?.roomNumber
      ? `Phòng ${contract.roomNumber}`
      : `Phòng #${item.roomId || item.id}`;

    return (
      <View style={styles.billCard}>
        <View style={styles.cardHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.billTitle}>
              Hóa đơn #{item.id} · {roomLabel}
            </Text>
            <Text style={styles.billingMonth}>
              Kỳ cước: {item.monthYear || 'Hàng tháng'}
              {item.issueDate ? ` · Xuất: ${item.issueDate}` : ''}
              {item.dueDate ? ` · Hạn: ${item.dueDate}` : ''}
            </Text>
          </View>
          <View style={[styles.statusBadge, isPaid ? styles.statusPaid : styles.statusUnpaid]}>
            <Text style={[styles.statusText, isPaid ? styles.textPaid : styles.textUnpaid]}>
              {isPaid ? '✓ ĐÃ THANH TOÁN' : '⏳ CHƯA THANH TOÁN'}
            </Text>
          </View>
        </View>

        <View style={styles.detailGrid}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Tiền phòng:</Text>
            <Text style={styles.detailValue}>{formatFee(item.roomAmount)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Tiền điện:</Text>
            <Text style={styles.detailValue}>{formatFee(item.electricityAmount)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Tiền nước:</Text>
            <Text style={styles.detailValue}>{formatFee(item.waterAmount)}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Tiền rác:</Text>
            <Text style={styles.detailValue}>{formatFee(item.garbageAmount, 'Miễn phí')}</Text>
          </View>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Tiền Wifi:</Text>
            <Text style={styles.detailValue}>{formatFee(item.wifiAmount, 'Miễn phí')}</Text>
          </View>
          {Number(item.otherAmount || 0) > 0 && (
            <View style={styles.detailItem}>
              <Text style={styles.detailLabel}>
                {item.otherDescription || 'Phụ phí khác'}:
              </Text>
              <Text style={styles.detailValue}>{formatFee(item.otherAmount)}</Text>
            </View>
          )}
        </View>

        {!!item.note && (
          <Text style={styles.noteText}>📝 Ghi chú: {item.note}</Text>
        )}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Tổng thanh toán:</Text>
          <Text style={styles.totalAmount}>{formatVnd(item.totalAmount)}</Text>
        </View>

        {!isPaid && (
          <View style={styles.actionsRow}>
            {contract?.landlordPhone ? (
              <TouchableOpacity
                style={styles.zaloBtn}
                onPress={() => handleOpenZalo(contract.landlordPhone)}
              >
                <Text style={styles.zaloBtnText}>💬 Báo tiền Zalo</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              style={[styles.payBtn, { flex: 1 }]}
              onPress={() => handleOpenPayment(item)}
              disabled={loadingQrId === item.id}
              activeOpacity={0.8}
            >
              <Ionicons name="qr-code-outline" size={16} color="#fff" />
              <Text style={styles.payBtnText}>
                {loadingQrId === item.id ? 'Đang tải QR...' : 'Xem QR & Thanh Toán'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Đang tải danh sách hóa đơn...</Text>
        </View>
      ) : (
        <FlatList
          data={bills}
          keyExtractor={(item, index) => (item.id ? item.id.toString() : index.toString())}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchBills();
              }}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyEmoji}>🧾</Text>
              <Text style={styles.emptyTitle}>Không có hóa đơn cần thanh toán</Text>
              <Text style={styles.emptySubtitle}>
                Các hóa đơn tiền phòng & dịch vụ hàng tháng sẽ hiển thị tại đây.
              </Text>
            </View>
          }
        />
      )}

      {/* Modal QR Thanh Toán */}
      <Modal
        visible={!!qrModal}
        transparent
        animationType="slide"
        onRequestClose={() => setQrModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {qrModal?.isCustomQr ? 'Mã QR Cá Nhân Chủ Trọ' : 'Quét VietQR Thanh Toán'}
              </Text>
              <TouchableOpacity onPress={() => setQrModal(null)}>
                <Ionicons name="close" size={24} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {qrModal?.qrImageUrl ? (
                <Image
                  source={{ uri: qrModal.qrImageUrl }}
                  style={styles.qrImage}
                  resizeMode="contain"
                />
              ) : (
                <View style={styles.noQrBox}>
                  <Ionicons name="card-outline" size={36} color={COLORS.primary} />
                  <Text style={styles.noQrText}>
                    Chủ trọ chưa đính kèm ảnh QR, vui lòng chuyển khoản theo STK bên dưới:
                  </Text>
                </View>
              )}

              <View style={styles.bankBox}>
                <View style={styles.bankRow}>
                  <Text style={styles.bankLabel}>Số tiền:</Text>
                  <Text style={styles.bankAmount}>{formatVnd(qrModal?.amount)}</Text>
                </View>
                {!!qrModal?.bankName && (
                  <View style={styles.bankRow}>
                    <Text style={styles.bankLabel}>Ngân hàng:</Text>
                    <Text style={styles.bankValue}>{qrModal.bankName}</Text>
                  </View>
                )}
                {!!qrModal?.bankAccount && (
                  <View style={styles.bankRow}>
                    <Text style={styles.bankLabel}>Số tài khoản:</Text>
                    <Text style={styles.bankValue}>{qrModal.bankAccount}</Text>
                  </View>
                )}
                {!!qrModal?.accountHolder && (
                  <View style={styles.bankRow}>
                    <Text style={styles.bankLabel}>Chủ tài khoản:</Text>
                    <Text style={styles.bankValue}>{qrModal.accountHolder}</Text>
                  </View>
                )}
                {!!qrModal?.paymentCode && (
                  <View style={styles.bankRow}>
                    <Text style={styles.bankLabel}>Nội dung CK:</Text>
                    <Text style={styles.bankValue}>{qrModal.paymentCode}</Text>
                  </View>
                )}
              </View>

              <Text style={styles.modalHint}>
                Sau khi chuyển khoản thành công, hãy nhắn Zalo cho chủ trọ để chủ trọ bấm xác nhận
                trạng thái "Đã thanh toán".
              </Text>

              <View style={styles.modalActions}>
                {!!qrModal?.landlordPhone && (
                  <TouchableOpacity
                    style={[styles.zaloBtn, { flex: 1, justifyContent: 'center', paddingVertical: 12 }]}
                    onPress={() => handleOpenZalo(qrModal.landlordPhone)}
                  >
                    <Text style={styles.zaloBtnText}>💬 Gửi bill qua Zalo</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.payBtn, { flex: 1 }]}
                  onPress={() => {
                    setQrModal(null);
                    fetchBills();
                  }}
                >
                  <Text style={styles.payBtnText}>Cập nhật trạng thái</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 10, color: COLORS.textMuted },
  listContent: { padding: 16, paddingBottom: 32 },
  billCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 12,
  },
  billTitle: { fontSize: SIZES.base, fontWeight: '700', color: COLORS.text },
  billingMonth: { fontSize: 12, color: COLORS.textMuted, marginTop: 3 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: SIZES.radiusSm },
  statusPaid: { backgroundColor: '#DCFCE7' },
  statusUnpaid: { backgroundColor: '#FEF3C7' },
  statusText: { fontSize: 11, fontWeight: '700' },
  textPaid: { color: COLORS.success },
  textUnpaid: { color: COLORS.warning },
  detailGrid: {
    backgroundColor: COLORS.background,
    padding: 12,
    borderRadius: SIZES.radiusSm,
    marginBottom: 10,
  },
  detailItem: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  detailLabel: { fontSize: 13, color: COLORS.textMuted },
  detailValue: { fontSize: 13, color: COLORS.text, fontWeight: '600' },
  noteText: { fontSize: 12, color: COLORS.textMuted, marginBottom: 10, fontStyle: 'italic' },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    marginBottom: 12,
  },
  totalLabel: { fontSize: SIZES.md, fontWeight: '600', color: COLORS.text },
  totalAmount: { fontSize: SIZES.lg, fontWeight: '800', color: COLORS.primary },
  actionsRow: { flexDirection: 'row', gap: 8 },
  payBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: SIZES.radiusSm,
    alignItems: 'center',
  },
  payBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  zaloBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: SIZES.radiusSm,
  },
  zaloBtnText: { color: '#0284C7', fontWeight: '700', fontSize: 13 },
  emptyContainer: { alignItems: 'center', marginTop: 70, paddingHorizontal: 28 },
  emptyEmoji: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: SIZES.lg, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  emptySubtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  qrImage: {
    width: '100%',
    height: 250,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    marginBottom: 14,
  },
  noQrBox: {
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    marginBottom: 14,
  },
  noQrText: { textAlign: 'center', color: COLORS.textMuted, fontSize: 13, marginTop: 8 },
  bankBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  bankRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  bankLabel: { fontSize: 13, color: COLORS.textMuted },
  bankValue: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  bankAmount: { fontSize: 15, fontWeight: '800', color: COLORS.danger },
  modalHint: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18, marginBottom: 14 },
  modalActions: { flexDirection: 'row', gap: 10, paddingBottom: 10 },
});

export default MyBillsScreen;
