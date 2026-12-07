import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import CustomInput from '../../components/CustomInput';
import CustomButton from '../../components/CustomButton';
import { COLORS, SIZES } from '../../constants/theme';

export const RegisterScreen = ({ navigation }) => {
  const { register } = useAuth();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phoneNumber: '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (key, val) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
  };

  const handleRegister = async () => {
    if (!formData.fullName.trim() || !formData.email.trim() || !formData.password) {
      Alert.alert('Lỗi', 'Vui lòng nhập đầy đủ Họ tên, Email và Mật khẩu');
      return;
    }

    if (formData.password.length < 6) {
      Alert.alert('Lỗi', 'Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      Alert.alert('Lỗi', 'Mật khẩu xác nhận không khớp!');
      return;
    }

    try {
      setLoading(true);
      await register({
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phoneNumber: formData.phoneNumber.trim(),
        password: formData.password,
      });
      Alert.alert('Thành công', 'Đăng ký tài khoản thành công! Vui lòng đăng nhập.', [
        { text: 'Đăng nhập', onPress: () => navigation.navigate('Login') },
      ]);
    } catch (error) {
      Alert.alert('Đăng ký thất bại', error.message || 'Đã xảy ra lỗi khi tạo tài khoản');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.formTitle}>Tạo Tài Khoản Mới</Text>
          <Text style={styles.formSubtitle}>Dành cho Sinh viên & Người tìm trọ</Text>

          <CustomInput
            label="Họ và tên"
            placeholder="Ví dụ: Nguyễn Văn A"
            value={formData.fullName}
            onChangeText={(v) => handleChange('fullName', v)}
          />

          <CustomInput
            label="Email"
            placeholder="Ví dụ: sinhvien@gmail.com"
            value={formData.email}
            onChangeText={(v) => handleChange('email', v)}
            keyboardType="email-address"
          />

          <CustomInput
            label="Số điện thoại"
            placeholder="Ví dụ: 0901234567"
            value={formData.phoneNumber}
            onChangeText={(v) => handleChange('phoneNumber', v)}
            keyboardType="phone-pad"
          />

          <CustomInput
            label="Mật khẩu (tối thiểu 6 ký tự)"
            placeholder="Nhập mật khẩu"
            value={formData.password}
            onChangeText={(v) => handleChange('password', v)}
            secureTextEntry
          />

          <CustomInput
            label="Xác nhận mật khẩu"
            placeholder="Nhập lại mật khẩu"
            value={formData.confirmPassword}
            onChangeText={(v) => handleChange('confirmPassword', v)}
            secureTextEntry
          />

          <CustomButton
            title="Đăng Ký"
            onPress={handleRegister}
            loading={loading}
            style={styles.submitBtn}
          />

          <View style={styles.loginPrompt}>
            <Text style={styles.promptText}>Đã có tài khoản? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.loginLink}>Đăng nhập</Text>
            </TouchableOpacity>
          </View>
        </View>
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
    marginBottom: 18,
  },
  submitBtn: {
    marginTop: 6,
  },
  loginPrompt: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 18,
  },
  promptText: {
    color: COLORS.textMuted,
    fontSize: SIZES.sm,
  },
  loginLink: {
    color: COLORS.primary,
    fontWeight: '700',
    fontSize: SIZES.sm,
  },
});

export default RegisterScreen;
