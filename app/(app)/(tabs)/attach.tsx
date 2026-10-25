import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import { router } from "expo-router";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { authErrorMessage } from "../../../src/api/auth";
import { deleteAttachment, listAttachments, uploadAttachment } from "../../../src/api/attachments";
import { Button, ErrorText, Loading, PageHeading } from "../../../src/components/ui";
import { usePatientStore } from "../../../src/stores/patientStore";
import { colors, space } from "../../../src/theme";

export default function AttachScreen() {
  const patientId = usePatientStore((s) => s.selectedPatientId);
  const queryClient = useQueryClient();

  const listQuery = useQuery({
    queryKey: ["attachments", patientId],
    queryFn: () => listAttachments(patientId!),
    enabled: !!patientId,
  });

  const uploadMutation = useMutation({
    mutationFn: async () => {
      const picked = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets?.[0]) throw new Error("Cancelado");
      const asset = picked.assets[0];
      return uploadAttachment(
        patientId!,
        {
          uri: asset.uri,
          name: asset.name,
          type: asset.mimeType ?? "application/octet-stream",
        },
        "PATIENT",
        patientId!,
      );
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attachments", patientId] }),
    onError: (err) => {
      if (String(err.message) !== "Cancelado") Alert.alert("Upload", authErrorMessage(err));
    },
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteAttachment(patientId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["attachments", patientId] }),
  });

  if (!patientId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
        <PageHeading title="Anexos" onBack={() => router.back()} />
      </SafeAreaView>
    );
  }
  if (listQuery.isLoading) return <Loading />;

  return (
    <SafeAreaView style={styles.safe} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
        <PageHeading
          title="Anexos"
          subtitle="S3 se configurado; senão disco local no servidor"
          onBack={() => router.back()}
        />
        <ErrorText>{listQuery.error ? authErrorMessage(listQuery.error) : null}</ErrorText>
        <Button
          label={uploadMutation.isPending ? "Enviando…" : "Escolher arquivo"}
          onPress={() => uploadMutation.mutate()}
          disabled={uploadMutation.isPending}
        />
        {(listQuery.data ?? []).map((f) => (
          <View key={f.id} style={styles.card}>
            <Text style={styles.name}>{f.originalName}</Text>
            <Text style={styles.meta}>
              {f.storage} · {Math.round(f.sizeBytes / 1024)} KB
              {f.entityType ? ` · ${f.entityType}` : ""}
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
        ))}
        {!listQuery.data?.length ? <Text style={styles.empty}>Nenhum anexo ainda.</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  card: {
    borderWidth: 1.5,
    borderColor: "#B9A8E8",
    backgroundColor: "#FAF8FF",
    borderRadius: 14,
    padding: 14,
    gap: 8,
  },
  name: { fontWeight: "700", color: colors.textStrong },
  meta: { fontSize: 11, color: colors.muted },
  empty: { textAlign: "center", color: colors.muted, marginTop: 24 },
});
