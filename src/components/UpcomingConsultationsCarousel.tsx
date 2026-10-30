import { router } from "expo-router";
import { CalendarClock } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Dimensions,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { Consultation } from "../api/consultations";
import { fortalezaDateKey } from "../lib/agendaCalendar";
import { cardShadowStyle, radius, space, type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { BottomSheet, Button } from "./ui";

const AUTO_MS = 5000;

function formatDayShort(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      timeZone: "America/Fortaleza",
    });
  } catch {
    return iso;
  }
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Fortaleza",
    });
  } catch {
    return "";
  }
}

function formatDateTimeLong(iso: string) {
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Fortaleza",
    });
  } catch {
    return iso;
  }
}

function careSiteLines(c: Consultation) {
  const site = c.careSite;
  if (!site) return [] as string[];
  const lines: string[] = [];
  const head = [site.organizationName, site.name].filter(Boolean).join(" · ");
  if (head) lines.push(head);
  if (site.addressLine) lines.push(site.addressLine);
  const city = site.city
    ? `${site.city}${site.state ? `/${site.state}` : ""}`
    : "";
  if (city) lines.push(city);
  return lines;
}

export function UpcomingConsultationsCarousel({
  consultations,
}: {
  consultations: Consultation[];
}) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors, isDark), [colors, isDark]);
  const listRef = useRef<FlatList<Consultation>>(null);
  const indexRef = useRef(0);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<Consultation | null>(null);
  const [paused, setPaused] = useState(false);
  const pageWidth = useMemo(
    () => Dimensions.get("window").width - space.lg * 2,
    [],
  );

  const count = consultations.length;

  useEffect(() => {
    if (count <= 1 || paused || selected) return;
    const id = setInterval(() => {
      const next = (indexRef.current + 1) % count;
      indexRef.current = next;
      setIndex(next);
      try {
        listRef.current?.scrollToIndex({ index: next, animated: true });
      } catch {
        listRef.current?.scrollToOffset({ offset: next * pageWidth, animated: true });
      }
    }, AUTO_MS);
    return () => clearInterval(id);
  }, [count, paused, selected, pageWidth]);

  const onMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = e.nativeEvent.contentOffset.x;
      const i = Math.round(x / Math.max(1, pageWidth));
      const clamped = Math.max(0, Math.min(count - 1, i));
      indexRef.current = clamped;
      setIndex(clamped);
      setPaused(false);
    },
    [count, pageWidth],
  );

  if (count === 0) return null;

  return (
    <View style={styles.wrap}>
      <Text style={styles.sectionLabel}>Consultas agendadas</Text>
      <FlatList
        ref={listRef}
        data={consultations}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={pageWidth}
        snapToAlignment="start"
        disableIntervalMomentum
        getItemLayout={(_, i) => ({
          length: pageWidth,
          offset: pageWidth * i,
          index: i,
        })}
        onScrollBeginDrag={() => setPaused(true)}
        onMomentumScrollEnd={onMomentumEnd}
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [
              styles.card,
              { width: pageWidth },
              pressed && { opacity: 0.92 },
            ]}
            onPress={() => {
              setPaused(true);
              setSelected(item);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Detalhes da consulta ${item.title?.trim() || "médica"}`}
          >
            <View style={[styles.iconChip, { backgroundColor: colors.primarySoft }]}>
              <CalendarClock size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.title} numberOfLines={1}>
                {item.title?.trim() || "Consulta médica"}
              </Text>
              <Text style={styles.meta} numberOfLines={1}>
                {item.scheduledAt
                  ? `${formatDayShort(item.scheduledAt)} · ${formatTime(item.scheduledAt)}`
                  : ""}
              </Text>
            </View>
          </Pressable>
        )}
      />
      {count > 1 ? (
        <View style={styles.dots}>
          {consultations.map((c, i) => (
            <View
              key={c.id}
              style={[styles.dot, i === index && styles.dotActive]}
            />
          ))}
        </View>
      ) : null}

      <BottomSheet
        visible={!!selected}
        onClose={() => {
          setSelected(null);
          setPaused(false);
        }}
        title={selected?.title?.trim() || "Consulta médica"}
      >
        {selected ? (
          <View style={{ gap: 12 }}>
            {selected.scheduledAt ? (
              <Text style={styles.detailLine}>
                {formatDateTimeLong(selected.scheduledAt)}
              </Text>
            ) : null}
            {selected.physicianName ? (
              <View>
                <Text style={styles.detailLabel}>Médico</Text>
                <Text style={styles.detailValue}>{selected.physicianName}</Text>
              </View>
            ) : null}
            {careSiteLines(selected).length ? (
              <View>
                <Text style={styles.detailLabel}>Local</Text>
                {careSiteLines(selected).map((line) => (
                  <Text key={line} style={styles.detailValue}>
                    {line}
                  </Text>
                ))}
              </View>
            ) : null}
            <Button
              label="Ver na agenda"
              onPress={() => {
                const date = selected.scheduledAt
                  ? fortalezaDateKey(selected.scheduledAt)
                  : undefined;
                setSelected(null);
                setPaused(false);
                router.push({
                  pathname: "/(app)/agenda",
                  params: date ? { date } : undefined,
                });
              }}
            />
            <Button
              label="Fechar"
              secondary
              onPress={() => {
                setSelected(null);
                setPaused(false);
              }}
            />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
}

function makeStyles(c: ThemeColors, isDark: boolean) {
  const elev = cardShadowStyle(c, isDark);
  return StyleSheet.create({
    wrap: { marginBottom: space.md },
    sectionLabel: {
      marginTop: 8,
      marginBottom: 10,
      fontSize: 13,
      fontWeight: "700",
      color: c.muted,
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: c.card,
      borderRadius: radius.md,
      padding: 14,
      borderWidth: 1,
      borderColor: c.line,
      ...elev,
    },
    iconChip: {
      width: 36,
      height: 36,
      borderRadius: radius.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      fontSize: 14,
      fontWeight: "600",
      color: c.textStrong,
      lineHeight: 20,
    },
    meta: { fontSize: 12.5, color: c.text, marginTop: 2, lineHeight: 17 },
    dots: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 6,
      marginTop: 10,
    },
    dot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: c.line,
    },
    dotActive: { backgroundColor: c.primary, width: 14 },
    detailLabel: {
      fontSize: 11,
      fontWeight: "700",
      color: c.muted,
      textTransform: "uppercase",
      letterSpacing: 0.3,
      marginBottom: 2,
    },
    detailValue: { fontSize: 14, color: c.textStrong, lineHeight: 20 },
    detailLine: {
      fontSize: 14,
      fontWeight: "600",
      color: c.textStrong,
      textTransform: "capitalize",
    },
  });
}
