import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as DocumentPicker from "expo-document-picker";
import { Download, Eye, FileText, Trash2, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { authErrorMessage } from "../api/auth";
import {
  deleteAttachment,
  downloadAttachmentFile,
  fetchAttachmentBlob,
  listAttachments,
  resolveUploadMime,
  revokeAttachmentUrl,
  uploadAttachment,
  type AttachmentMeta,
} from "../api/attachments";
import {
  isAllowedLaudoMime,
  LAUDO_ENTITY_TYPE,
  LAUDO_MIME_TYPES,
  laudoMimeLabel,
  type LaudoFile,
} from "../lib/laudo";
import { type ThemeColors } from "../theme";
import { useTheme } from "../theme/ThemeProvider";
import { ConfirmModal } from "./ConfirmModal";
import { Button, ErrorText } from "./ui";

type Props = {
  patientId: string;
  /** Arquivo pendente (ainda não enviado) — ex.: no cadastro antes do save. */
  pendingFile?: LaudoFile | null;
  onPendingChange?: (file: LaudoFile | null) => void;
  /** Se false, bloqueia novo upload; a lista continua visível. */
  canUpload?: boolean;
  compact?: boolean;
};

type PreviewState = {
  url: string;
  name: string;
  contentType: string;
};

function isImageMime(contentType: string) {
  return contentType.toLowerCase().startsWith("image/");
}

export function LaudoManager({
  patientId,
  pendingFile,
  onPendingChange,
  canUpload = true,
  compact,
}: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AttachmentMeta | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const listQuery = useQuery({
    queryKey: ["attachments", patientId, LAUDO_ENTITY_TYPE],
    queryFn: () => listAttachments(patientId, LAUDO_ENTITY_TYPE),
    enabled: !!patientId,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: LaudoFile) =>
      uploadAttachment(patientId, file, LAUDO_ENTITY_TYPE, patientId),
    onSuccess: async (created) => {
      onPendingChange?.(null);
      setActionError(null);
      queryClient.setQueryData(
        ["attachments", patientId, LAUDO_ENTITY_TYPE],
        (prev: Awaited<ReturnType<typeof listAttachments>> | undefined) => {
          const list = Array.isArray(prev) ? prev : [];
          if (list.some((item) => item.id === created.id)) return list;
          return [created, ...list];
        },
      );
      await queryClient.invalidateQueries({
        queryKey: ["attachments", patientId],
      });
    },
    onError: (err) => setActionError(authErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteAttachment(patientId, id),
    onSuccess: (_data, id) => {
      setActionError(null);
      setPendingDelete(null);
      queryClient.setQueryData(
        ["attachments", patientId, LAUDO_ENTITY_TYPE],
        (prev: AttachmentMeta[] | undefined) =>
          Array.isArray(prev) ? prev.filter((item) => item.id !== id) : prev,
      );
      void queryClient.invalidateQueries({ queryKey: ["attachments", patientId] });
    },
    onError: (err) => {
      setActionError(authErrorMessage(err));
    },
  });

  const pickFile = async () => {
    const picked = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
      type: [...LAUDO_MIME_TYPES],
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    const type = resolveUploadMime(asset.name, asset.mimeType);
    if (!isAllowedLaudoMime(type, asset.name)) {
      setActionError("Envie apenas PDF, PNG ou JPEG.");
      return;
    }
    const file: LaudoFile = { uri: asset.uri, name: asset.name, type };
    if (onPendingChange) {
      onPendingChange(file);
      return;
    }
    uploadMutation.mutate(file);
  };

  const closePreview = () => {
    if (preview?.url) revokeAttachmentUrl(preview.url);
    setPreview(null);
  };

  const viewAttachment = async (item: AttachmentMeta) => {
    setBusyId(item.id);
    setActionError(null);
    try {
      const file = await fetchAttachmentBlob(patientId, item.id, item.originalName);
      if (isImageMime(file.contentType) || isImageMime(item.contentType)) {
        setPreview({
          url: file.objectUrl,
          name: file.fileName,
          contentType: file.contentType,
        });
        return;
      }
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.open(file.objectUrl, "_blank", "noopener,noreferrer");
        setTimeout(() => revokeAttachmentUrl(file.objectUrl), 120_000);
        return;
      }
      setActionError(
        "Pré-visualização de PDF disponível no navegador. Use Baixar para salvar o arquivo.",
      );
      revokeAttachmentUrl(file.objectUrl);
    } catch (err) {
      setActionError(authErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const downloadAttachment = async (item: AttachmentMeta) => {
    setBusyId(item.id);
    setActionError(null);
    try {
      await downloadAttachmentFile(patientId, item.id, item.originalName);
    } catch (err) {
      setActionError(authErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const laudos = listQuery.data ?? [];

  return (
    <View style={[styles.wrap, compact && styles.wrapCompact]}>
      <Text style={styles.title}>Laudo do diagnóstico</Text>
      <Text style={styles.hint}>
        PDF, PNG ou JPEG. Opcional, mas recomendado se o diagnóstico estiver confirmado.
      </Text>
      <ErrorText>{listQuery.error ? authErrorMessage(listQuery.error) : null}</ErrorText>
      <ErrorText>{actionError}</ErrorText>

      {pendingFile ? (
        <View style={styles.card}>
          <FileText size={18} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{pendingFile.name}</Text>
            <Text style={styles.meta}>
              Pronto para enviar · {laudoMimeLabel(pendingFile.type)}
            </Text>
          </View>
          <Pressable
            onPress={() => onPendingChange?.(null)}
            hitSlop={8}
            accessibilityLabel="Remover arquivo pendente"
          >
            <Trash2 size={18} color={colors.red} />
          </Pressable>
        </View>
      ) : null}

      {laudos.map((f) => {
        const busy = busyId === f.id || removeMutation.isPending;
        return (
          <View key={f.id} style={styles.card}>
            <FileText size={18} color={colors.primary} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.name} numberOfLines={2}>
                {f.originalName}
              </Text>
              <Text style={styles.meta}>
                {laudoMimeLabel(f.contentType)} · {Math.round(f.sizeBytes / 1024)} KB
              </Text>
            </View>
            <View style={styles.actions}>
              {busy ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <>
                  <Pressable
                    onPress={() => void viewAttachment(f)}
                    hitSlop={8}
                    style={styles.iconBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Visualizar ${f.originalName}`}
                  >
                    <Eye size={18} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    onPress={() => void downloadAttachment(f)}
                    hitSlop={8}
                    style={styles.iconBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Baixar ${f.originalName}`}
                  >
                    <Download size={18} color={colors.primary} />
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setActionError(null);
                      setPendingDelete(f);
                    }}
                    hitSlop={8}
                    style={styles.iconBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Excluir ${f.originalName}`}
                  >
                    <Trash2 size={18} color={colors.red} />
                  </Pressable>
                </>
              )}
            </View>
          </View>
        );
      })}

      {!pendingFile && !laudos.length ? (
        <Text style={styles.empty}>Nenhum laudo anexado ainda.</Text>
      ) : null}

      <Button
        label={
          uploadMutation.isPending
            ? "Enviando…"
            : pendingFile || laudos.length
              ? "Trocar / adicionar laudo"
              : "Anexar laudo"
        }
        secondary
        onPress={() => void pickFile()}
        disabled={uploadMutation.isPending || !canUpload}
      />

      <ConfirmModal
        visible={!!pendingDelete}
        title="Remover laudo"
        message={
          pendingDelete
            ? `Excluir “${pendingDelete.originalName}”? Essa ação não pode ser desfeita.`
            : ""
        }
        confirmLabel="Remover"
        cancelLabel="Cancelar"
        destructive
        confirming={removeMutation.isPending}
        onConfirm={() => {
          if (pendingDelete) removeMutation.mutate(pendingDelete.id);
        }}
        onCancel={() => {
          if (!removeMutation.isPending) setPendingDelete(null);
        }}
      />

      <Modal
        visible={!!preview}
        transparent
        animationType="fade"
        onRequestClose={closePreview}
      >
        <View style={styles.previewOverlay}>
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle} numberOfLines={1}>
              {preview?.name ?? "Laudo"}
            </Text>
            <Pressable
              onPress={closePreview}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Fechar visualização"
            >
              <X size={22} color={colors.onPrimary} />
            </Pressable>
          </View>
          {preview ? (
            <Image
              source={{ uri: preview.url }}
              style={styles.previewImage}
              resizeMode="contain"
              accessibilityLabel={preview.name}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

/** Envia laudo pendente após criar/atualizar paciente. */
export async function uploadPendingLaudo(patientId: string, file: LaudoFile) {
  return uploadAttachment(patientId, file, LAUDO_ENTITY_TYPE, patientId);
}

function makeStyles(c: ThemeColors) {
  return StyleSheet.create({
    wrap: {
      gap: 10,
      marginTop: 8,
      padding: 14,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.line,
      backgroundColor: c.soft,
    },
    wrapCompact: { marginTop: 0 },
    title: { fontSize: 14, fontWeight: "700", color: c.textStrong },
    hint: { fontSize: 12, color: c.muted, lineHeight: 17 },
    card: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      padding: 12,
      borderRadius: 12,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.line,
    },
    name: { fontSize: 13, fontWeight: "600", color: c.textStrong },
    meta: { fontSize: 11, color: c.muted, marginTop: 2 },
    empty: { fontSize: 12, color: c.muted, fontStyle: "italic" },
    actions: { flexDirection: "row", alignItems: "center", gap: 4 },
    iconBtn: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
    },
    previewOverlay: {
      flex: 1,
      backgroundColor: "rgba(8, 18, 22, 0.92)",
      paddingTop: Platform.OS === "web" ? 24 : 48,
      paddingHorizontal: 16,
      paddingBottom: 24,
    },
    previewHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      marginBottom: 16,
    },
    previewTitle: {
      flex: 1,
      color: c.onPrimary,
      fontSize: 14,
      fontWeight: "600",
    },
    previewImage: {
      flex: 1,
      width: "100%",
      borderRadius: 12,
      backgroundColor: "rgba(255,255,255,0.04)",
    },
  });
}
