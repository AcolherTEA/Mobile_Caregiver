import { Platform } from "react-native";

export type BiometricCapability = {
  available: boolean;
  enrolled: boolean;
  label: string;
  message: string;
};

export async function getBiometricCapability(): Promise<BiometricCapability> {
  if (Platform.OS === "web") {
    return {
      available: false,
      enrolled: false,
      label: "Biometria",
      message: "Biometria só está disponível no app do celular.",
    };
  }
  try {
    const LocalAuthentication = await import("expo-local-authentication");
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
    const face = types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION);
    const fingerprint = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT);
    const label = face && fingerprint ? "Face ID / digital" : face ? "Face ID" : fingerprint ? "Digital" : "Biometria";
    if (!hasHardware) {
      return {
        available: false,
        enrolled: false,
        label,
        message: "Este aparelho não tem biometria.",
      };
    }
    if (!enrolled) {
      return {
        available: true,
        enrolled: false,
        label,
        message: `Cadastre ${label.toLowerCase()} nas configurações do celular para usar.`,
      };
    }
    return {
      available: true,
      enrolled: true,
      label,
      message: `Use ${label} para entrar de novo sem digitar senha. A biometria não é enviada ao servidor.`,
    };
  } catch {
    return {
      available: false,
      enrolled: false,
      label: "Biometria",
      message: "Biometria indisponível neste ambiente.",
    };
  }
}

/** Pede biometria ao SO. Não lê nem armazena dados biométricos. */
export async function authenticateWithBiometrics(promptMessage?: string): Promise<{
  success: boolean;
  error?: string;
}> {
  if (Platform.OS === "web") {
    return { success: false, error: "Indisponível no navegador." };
  }
  try {
    const LocalAuthentication = await import("expo-local-authentication");
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: promptMessage ?? "Desbloquear Acolher TEA",
      cancelLabel: "Cancelar",
      disableDeviceFallback: false,
      fallbackLabel: "Usar senha do aparelho",
    });
    if (result.success) return { success: true };
    return { success: false, error: "Autenticação cancelada ou falhou." };
  } catch {
    return { success: false, error: "Não foi possível usar a biometria." };
  }
}
