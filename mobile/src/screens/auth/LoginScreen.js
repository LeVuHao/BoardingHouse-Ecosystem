import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import CustomInput from '../../components/CustomInput';
import CustomButton from '../../components/CustomButton';
import { COLORS, SIZES } from '../../constants/theme';
import { getApiBaseUrl } from '../../constants/config';
import { updateClientBaseUrl } from '../../api/client';

export const LoginScreen = ({ navigation }) => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const [showServerBox, setShowServerBox] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());

  useEffect(() => {
    setServerUrl(getApiBaseUrl());
  }, []);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Thông báo', 'Vui lòng nhập đầy đủ Email và mật khẩu');
      return;
    }

    try {
      setLoading(true);
      await login({ email: email.trim(), password });
    } catch (error) {
      Alert.alert(
        'Đăng nhập thất bại',
        error.message || 'Email hoặc mật khẩu không chính xác hoặc chưa kết nối được máy chủ.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSaveServerUrl = async () => {
    const updated = await updateClientBaseUrl(serverUrl);
    setServerUrl(updated);
    setShowServerBox(false);
    Alert.alert('Đã lưu địa chỉ Backend', `App sẽ kết nối tới:\n${updated}`);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.brandTitle}>🏠 Roomily</Text>
          <Text style={styles.subtitle}>Hệ sinh thái tìm trọ & bạn ở ghép</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.formTitle}>Đăng Nhập</Text>
          <Text style={styles.formSubtitle}>Đồng bộ tài khoản với hệ thống Web Roomily</Text>

          <CustomInput
            label="Email"
            placeholder="Ví dụ: n23dccn154@student.ptithcm.edu.vn"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />

          <CustomInput
            label="Mật khẩu"
            placeholder="Nhập mật khẩu của bạn"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />

          <CustomButton
            title="Đăng Nhập"
            onPress={handleLogin}
            loading={loading}
            style={styles.submitBtn}
          />

          <View style={styles.registerPrompt}>
            <Text style={styles.promptText}>Chưa có tài khoản? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={styles.registerLink}>Đăng ký ngay</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Tiện ích cấu hình URL Backend khi demo trên điện thoại thật */}
        <TouchableOpacity
          style={styles.serverToggle}
          onPress={() => setShowServerBox((v) => !v)}
        >
          <Ionicons name="server-outline" size={15} color={COLORS.textMuted} />
          <Text style={styles.serverToggleText}>
            Cấu hình Server API ({getApiBaseUrl().replace('http://', '').replace('https://', '')})
          </Text>
        </TouchableOpacity>

        {showServerBox && (
          <View style={styles.serverBox}>
            <Text style={styles.serverLabel}>
              Dán link Cloudflare Tunnel (https://...trycloudflare.com/api/v1) hoặc IP LAN:
            </Text>
            <TextInput
              style={styles.serverInput}
              value={serverUrl}
              onChangeText={setServerUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.1.x:8080/api/v1"
            />
            <TouchableOpacity style={styles.serverSaveBtn} onPress={handleSaveServerUrl}>
              <Text style={styles.serverSaveText}>Lưu & Áp dụng</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: COLORS.primary,
  },
  subtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textMuted,
    marginTop: 6,
  },
  card: {
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusLg,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  formTitle: {
    fontSize: SIZES.xl,
    fontWeight: '800',
    color: COLORS.text,
  },
  formSubtitle: {
    fontSize: SIZES.sm,
    color: COLORS.textMuted,
    marginTop: 4,
    marginBottom: 20,
  },
  submitBtn: {
    marginTop: 6,
  },
  registerPrompt: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  promptText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  registerLink: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: SIZES.sm,
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingVertical: 6,
  },
  serverToggleText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  serverBox: {
    marginTop: 8,
    backgroundColor: COLORS.cardBg,
    borderRadius: SIZES.radiusMd,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  serverLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  serverInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusSm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: COLORS.text,
    marginBottom: 10,
  },
  serverSaveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.radiusSm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  serverSaveText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 13,
  },
});

export default LoginScreen;
