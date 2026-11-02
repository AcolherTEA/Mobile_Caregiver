import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../src/api/auth";
import {
  deleteAttachment,
  listAttachments,
  pickAttachmentFile,
  uploadAttachment,
} from "../../src/api/attachments";
import { useToast } from "../../src/components/Toast";
import { PageSkeleton } from "../../src/components/Skeleton";
import { Button, ErrorText, PageHeading } from "../../src/components/ui";
import { attachmentEntityLabel, LAUDO_MIME_TYPES } from "../../src/lib/laudo";
import { usePatientStore } from "../../src/stores/patientStore";
import { space, type ThemeColors } from "../../src/theme";
import { useTheme } from "../../src/theme/ThemeProvider";

export default function AttachScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const toast = useToast();
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ["attachments", patientId],
    queryFn: () => listAttachments(patientId!),
    enabled: !!patientId,
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const picked = await pickAttachmentFile([...LAUDO_MIME_TYPES]);
      if (!picked) throw new Error("Cancelado");
      return uploadAttachment(patientId!, picked, "PATIENT", patientId!);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attachments", patientId] });
      toast.success("Anexo enviado.");
    },
    onError: (err) => {
      if (String(err.message) !== "Cancelado") toast.error(authErrorMessage(err));
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteAttachment(patientId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attachments", patientId] }),
    onError: (err) => toast.error(authErrorMessage(err)),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Anexos" onBack={() => router.back()} />
      </SafeAreaView>
    );
  }
  if (listQuery.isLoading) {
    return (
      <PageSkeleton variant="list" title="Anexos" onBack={() => router.back()} />
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <PageHeading
          title="Anexos"
          subtitle="PDF ou imagem (PNG/JPEG), até o limite do servidor"
          onBack={() => router.back()}
        />
        <ErrorText>{listQuery.error ? authErrorMessage(listQuery.error) : null}</ErrorText>
        <Button
          label={uploadMutation.isPending ? "Enviando…" : "Escolher arquivo"}
          onPress={() => uploadMutation.mutate()}
          disabled={uploadMutation.isPending}
        />
        {(listQuery.data ?? []).map((f) => {
          const kind = attachmentEntityLabel(f.entityType);
          return (
            <View key={f.id} style={styles.card}>
              <Text style={styles.name}>{f.originalName}</Text>
              <Text style={styles.meta}>
                {Math.round(f.sizeBytes / 1024)} KB
                {kind ? ` · ${kind}` : ""}
              </Text>
              <Button
                label="Apagar"
                secondary
                onPress={() =>
                  Alert.alert("Apagar anexo", f.originalName, [
                    { text: "Cancelar", style: "cancel" },
                    {
                      text: "Apagar",
                      style: "destructive",
                      onPress: () => removeMutation.mutate(f.id),
                    },
                  ])
                }
              />
            </View>
          );
        })}
        {!listQuery.data?.length ? <Text style={styles.empty}>Nenhum anexo ainda.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: c.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  card: {
    borderWidth: 1.5,
    borderColor: c.inputBorder,
    backgroundColor: c.softBrand,
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  name: { fontWeight: "700", color: c.textStrong },
  meta: { fontSize: 11, color: c.muted },
  empty: { textAlign: "center", color: c.muted, marginTop: 24 },
});
}

