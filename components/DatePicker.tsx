import { View, Text, TouchableOpacity, Modal } from 'react-native';
import { useState } from 'react';
import { MaterialIcons } from '@expo/vector-icons';
import { useAppTheme } from '../constants/theme';

const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDisplayDate(dateStr: string) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return `${d.getDate()} ${shortMonths[d.getMonth()]} ${d.getFullYear()}`;
}

// ─── Calendar Modal ─────────────────────────────────────────────────────────
export function DatePickerModal({
  visible,
  value,
  title = 'Select Date',
  onConfirm,
  onClose,
}: {
  visible: boolean;
  value: string;
  title?: string;
  onConfirm: (date: string) => void;
  onClose: () => void;
}) {
  const { colors, radius, spacing } = useAppTheme();
  const initial = value ? new Date(value) : new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());
  const [selectedDay, setSelectedDay] = useState(initial.getDate());

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const days: (number | null)[] = [...Array(firstDayOfWeek).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
    setSelectedDay(1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
    setSelectedDay(1);
  };

  const confirm = () => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const dd = String(selectedDay).padStart(2, '0');
    onConfirm(`${viewYear}-${mm}-${dd}`);
    onClose();
  };

  const goToday = () => {
    const t = new Date();
    setViewYear(t.getFullYear());
    setViewMonth(t.getMonth());
    setSelectedDay(t.getDate());
  };

  const today = new Date();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.card, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, padding: spacing.xl, paddingBottom: spacing.xxl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xl }}>
            <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{title}</Text>
            <TouchableOpacity onPress={onClose}>
              <MaterialIcons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg }}>
            <TouchableOpacity onPress={prevMonth} style={{ padding: 8, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}>
              <MaterialIcons name="chevron-left" size={22} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity onPress={goToday}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
                {shortMonths[viewMonth]} {viewYear}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={nextMonth} style={{ padding: 8, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}>
              <MaterialIcons name="chevron-right" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', marginBottom: 6 }}>
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: colors.textMuted }}>{d}</Text>
            ))}
          </View>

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

          <TouchableOpacity
            onPress={confirm}
            style={{ marginTop: spacing.lg, backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.lg, alignItems: 'center' }}
          >
            <Text style={{ fontWeight: '800', fontSize: 15, color: '#000' }}>
              Confirm — {String(selectedDay).padStart(2, '0')} {shortMonths[viewMonth]} {viewYear}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Field: label + tappable button that opens the calendar modal ─────────
export function DateField({
  label,
  value,
  onChange,
  error,
  placeholder = 'Select date...',
  title,
}: {
  label: string;
  value: string;
  onChange: (date: string) => void;
  error?: string;
  placeholder?: string;
  title?: string;
}) {
  const { colors, radius, spacing, shadow } = useAppTheme();
  const [visible, setVisible] = useState(false);

  return (
    <View style={{ marginBottom: spacing.lg }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6, marginLeft: 2 }}>{label}</Text>
      <TouchableOpacity
        onPress={() => setVisible(true)}
        style={[
          { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 14 },
          {
            backgroundColor: colors.surface,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderColor: error ? colors.danger : value ? colors.primary : colors.border,
          },
          shadow('#000', 0.02, 1),
        ]}
      >
        <MaterialIcons name="calendar-today" size={18} color={value ? colors.primary : colors.textMuted} style={{ marginRight: 10 }} />
        <Text style={{ flex: 1, fontSize: 15, color: value ? colors.text : colors.textMuted, fontWeight: value ? '600' : '400' }}>
          {value ? formatDisplayDate(value) : placeholder}
        </Text>
        <MaterialIcons name="keyboard-arrow-down" size={22} color={colors.textSecondary} />
      </TouchableOpacity>
      {error && (
        <Text style={{ fontSize: 11, color: colors.danger, marginTop: 4, marginLeft: 2, fontWeight: '500' }}>{error}</Text>
      )}

      <DatePickerModal
        visible={visible}
        value={value}
        title={title ?? `Select ${label}`}
        onConfirm={onChange}
        onClose={() => setVisible(false)}
      />
    </View>
  );
}
