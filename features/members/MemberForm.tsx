import { View, ScrollView, Text, TouchableOpacity, Image, StyleSheet, Alert, Modal, FlatList } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { db, refreshDatabase } from '../../db/client';
import { members, feeRecords } from '../../db/schema';
import { useRouter } from 'expo-router';
import { pickMemberPhoto } from '../../utils/imagePicker';
import { MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { useAppTheme } from '../../constants/theme';

const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const shortMonths = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const memberSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  phone: z.string().min(1, 'Phone is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  monthlyFee: z.string().min(1, 'Monthly fee is required'),
  joinDate: z.string().min(1, 'Joining date is required'),
});

type MemberFormData = z.infer<typeof memberSchema>;

// ─── Mini Calendar Picker ───────────────────────────────────────────────────
function DatePickerModal({
  visible,
  value,
  onConfirm,
  onClose,
  colors,
  radius,
  spacing,
}: {
  visible: boolean;
  value: string;
  onConfirm: (date: string) => void;
  onClose: () => void;
  colors: any;
  radius: any;
  spacing: any;
}) {
  const initial = value ? new Date(value) : new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [selectedDay, setSelectedDay] = useState(initial.getDate());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun
  const days: (number | null)[] = [...Array(firstDayOfWeek).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
    setSelectedDay(1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
    setSelectedDay(1);
  };

  const confirm = () => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(selectedDay).padStart(2, '0');
    onConfirm(`${viewYear}-${mm}-${dd}`);
    onClose();
  };

  const today = new Date();

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: spacing.xl, paddingBottom: spacing.xxl }}>
          
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>Select Joining Date</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Month/Year navigation */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
            <TouchableOpacity onPress={prevMonth} style={{ padding: 8, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}>
              <MaterialIcons name="chevron-left" size={22} color={colors.text} />
            </TouchableOpacity>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
              {shortMonths[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity onPress={nextMonth} style={{ padding: 8, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}>
              <MaterialIcons name="chevron-right" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* Day of week labels */}
          <View style={{ flexDirection: 'row', marginBottom: 6 }}>
            {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
              <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{d}</Text>
            ))}
          </View>

          {/* Days grid */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {days.map((day, idx) => {
              const isSelected = day === selectedDay;
              const isToday = day === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear();
              return (
                <View key={idx} style={{ width: '14.28%', alignItems: 'center', marginBottom: 6 }}>
                  {day ? (
                    <TouchableOpacity
                      onPress={() => setSelectedDay(day)}
                      style={{
                        width: 36, height: 36, borderRadius: 18,
                        alignItems: 'center', justifyContent: 'center',
                        backgroundColor: isSelected ? colors.primary : isToday ? `${colors.primary}20` : 'transparent',
                      }}
                    >
                      <Text style={{
                        fontSize: 14, fontWeight: isSelected || isToday ? '700' : '400',
                        color: isSelected ? '#000' : isToday ? colors.primary : colors.text,
                      }}>
                        {day}
                      </Text>
                    </TouchableOpacity>
                  ) : <View style={{ width: 36, height: 36 }} />}
                </View>
              );
            })}
          </View>

          {/* Confirm button */}
          <TouchableOpacity
            onPress={confirm}
            style={{ marginTop: spacing.lg, backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.lg, alignItems: 'center' }}
          >
            <Text style={{ fontWeight: '800', fontSize: 15, color: '#000' }}>
              Confirm — {String(selectedDay).padStart(2,'0')} {shortMonths[viewMonth]} {viewYear}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Form ───────────────────────────────────────────────────────────────
export function MemberForm() {
  const router = useRouter();
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const { control, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<MemberFormData>({
    resolver: zodResolver(memberSchema),
    defaultValues: {
      name: '',
      phone: '',
      email: '',
      monthlyFee: '',
      joinDate: new Date().toISOString().split('T')[0],
    }
  });

  const joinDate = watch('joinDate');

  const formatDisplayDate = (dateStr: string) => {
    if (!dateStr) return 'Select date...';
    const d = new Date(dateStr);
    return `${d.getDate()} ${shortMonths[d.getMonth()]} ${d.getFullYear()}`;
  };

  const pickImage = async () => {
    const uri = await pickMemberPhoto();
    if (uri) setPhotoUri(uri);
  };

  const onSubmit = async (data: MemberFormData) => {
    try {
      const joinDateObj = new Date(data.joinDate);
      const dueDateObj = new Date(joinDateObj);
      dueDateObj.setMonth(dueDateObj.getMonth() + 1);
      const dueDate = dueDateObj.toISOString().split('T')[0];
      const dueMonth = monthNames[dueDateObj.getMonth()];
      const dueYear = dueDateObj.getFullYear();

      const insertResult = await db.insert(members).values({
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        monthlyFee: Number(data.monthlyFee),
        joinDate: joinDateObj.toISOString(),
        photo: photoUri,
      }).returning({ id: members.id });

      const newMemberId = insertResult[0].id;

      await db.insert(feeRecords).values({
        memberId: newMemberId,
        month: dueMonth,
        year: dueYear,
        amount: Number(data.monthlyFee),
        status: 'Unpaid',
        dueDate,
      }).returning({ id: feeRecords.id });

      refreshDatabase();
      router.back();
    } catch (error) {
      console.error(error);
      Alert.alert('Failed to Add Member', error instanceof Error ? error.message : 'An unexpected error occurred.');
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
      <View style={[styles.card, { backgroundColor: colors.card, borderRadius: radius.xxl, borderWidth: 1, borderColor: colors.border }, shadow('#000', 0.05, 3)]}>

        {/* Photo */}
        <View style={styles.photoContainer}>
          <TouchableOpacity onPress={pickImage} style={[styles.photoBtn, { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }]}>
            {photoUri
              ? <Image source={{ uri: photoUri }} style={styles.photoImg} />
              : <MaterialIcons name="add-a-photo" size={32} color={colors.textSecondary} />}
          </TouchableOpacity>
          <Text style={[styles.photoLabel, { color: colors.textSecondary }]}>Add Photo (Optional)</Text>
        </View>

        <Controller control={control} name="name"
          render={({ field: { onChange, value } }) => (
            <Input label="Full Name" placeholder="Ali Raza" value={value} onChangeText={onChange} error={errors.name?.message} />
          )}
        />
        <Controller control={control} name="phone"
          render={({ field: { onChange, value } }) => (
            <Input label="Phone Number" placeholder="0300 1234567" keyboardType="phone-pad" value={value} onChangeText={onChange} error={errors.phone?.message} />
          )}
        />
        <Controller control={control} name="email"
          render={({ field: { onChange, value } }) => (
            <Input label="Email (Optional)" placeholder="ali@example.com" keyboardType="email-address" value={value} onChangeText={onChange} error={errors.email?.message} autoCapitalize="none" />
          )}
        />

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Controller control={control} name="monthlyFee"
          render={({ field: { onChange, value } }) => (
            <Input label="Monthly Fee (PKR)" placeholder="5000" keyboardType="numeric" value={value ? value.toString() : ''} onChangeText={onChange} error={errors.monthlyFee?.message} />
          )}
        />

        {/* Date Picker Button */}
        <View style={{ marginBottom: spacing.lg }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6, marginLeft: 2 }}>Joining Date</Text>
          <TouchableOpacity
            onPress={() => setShowDatePicker(true)}
            style={[
              styles.dateBtn,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: errors.joinDate ? colors.danger : joinDate ? colors.primary : colors.border,
              },
              shadow('#000', 0.02, 1),
            ]}
          >
            <MaterialIcons name="calendar-today" size={18} color={joinDate ? colors.primary : colors.textMuted} style={{ marginRight: 10 }} />
            <Text style={{ flex: 1, fontSize: 15, color: joinDate ? colors.text : colors.textMuted, fontWeight: joinDate ? '600' : '400' }}>
              {formatDisplayDate(joinDate)}
            </Text>
            <MaterialIcons name="keyboard-arrow-down" size={22} color={colors.textSecondary} />
          </TouchableOpacity>
          {errors.joinDate && (
            <Text style={{ fontSize: 11, color: colors.danger, marginTop: 4, marginLeft: 2, fontWeight: '500' }}>
              {errors.joinDate.message}
            </Text>
          )}
        </View>

        {/* Info hint */}
        <View style={[styles.hintBox, { backgroundColor: `${colors.primary}12`, borderColor: `${colors.primary}30`, borderRadius: radius.md }]}>
          <MaterialIcons name="info-outline" size={15} color={colors.primary} />
          <Text style={[styles.hintText, { color: colors.primary }]}>
            First fee will be due exactly 1 month after the joining date.
          </Text>
        </View>

        <Button title="Save Member" onPress={handleSubmit(onSubmit)} loading={isSubmitting} style={{ marginTop: 12, marginBottom: 12 }} />
      </View>

      {/* Date Picker Modal */}
      <DatePickerModal
        visible={showDatePicker}
        value={joinDate}
        onConfirm={(date) => setValue('joinDate', date, { shouldValidate: true })}
        onClose={() => setShowDatePicker(false)}
        colors={colors}
        radius={radius}
        spacing={spacing}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { padding: 20 },
  photoContainer: { alignItems: 'center', marginBottom: 24, marginTop: 8 },
  photoBtn: { width: 100, height: 100, borderRadius: 50, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photoImg: { width: '100%', height: '100%' },
  photoLabel: { marginTop: 12, fontSize: 13, fontWeight: '500' },
  divider: { height: 1, marginVertical: 16 },
  dateBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
  hintBox: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderWidth: 1, marginBottom: 4 },
  hintText: { fontSize: 12, fontWeight: '500', flex: 1 },
});
