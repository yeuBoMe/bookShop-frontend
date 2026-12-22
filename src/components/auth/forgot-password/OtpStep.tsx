import { useEffect, useState } from "react";
import { Alert, Button, Form, Input } from "antd";
import { useTranslation } from "react-i18next";
import { maskEmail } from "@/services/helper";

interface OtpStepProps {
  email: string;
  otpExpiresAt: number;
  resendAvailableAt: number;
  loading: boolean;
  resendLoading: boolean;
  errorMessage: string | null;
  onVerify: (otp: string) => void;
  onResend: () => void;
  onBack: () => void;
}

const formatMMSS = (seconds: number): string => {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const OtpStep = ({
  email,
  otpExpiresAt,
  resendAvailableAt,
  loading,
  resendLoading,
  errorMessage,
  onVerify,
  onResend,
  onBack,
}: OtpStepProps) => {
  const { t } = useTranslation();
  const [otp, setOtp] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const expiresInSeconds = Math.max(0, Math.ceil((otpExpiresAt - now) / 1000));
  const resendInSeconds = Math.max(0, Math.ceil((resendAvailableAt - now) / 1000));
  const isExpired = expiresInSeconds === 0;
  const canVerify = otp.length === 6 && !isExpired;

  const handleSubmit = () => {
    if (canVerify) {
      onVerify(otp);
    }
  };

  return (
    <>
      <h1 className="login-title">{t("auth.forgot.otpTitle")}</h1>
      <p className="forgot-email-hint">
        {t("auth.forgot.otpSubtitle", { email: maskEmail(email) })}
      </p>

      {errorMessage && (
        <Alert
          className="forgot-alert"
          type="error"
          showIcon
          message={errorMessage}
          role="alert"
          aria-live="polite"
        />
      )}

      {isExpired && (
        <Alert
          className="forgot-alert"
          type="warning"
          showIcon
          message={t("auth.forgot.otpExpired")}
          aria-live="polite"
        />
      )}

      <Form layout="vertical" onFinish={handleSubmit}>
        <div className="forgot-otp-wrapper">
          <Input.OTP
            length={6}
            value={otp}
            autoFocus
            inputMode="numeric"
            formatter={(str) => str.replace(/\D/g, "")}
            onChange={(value) => setOtp(value.replace(/\D/g, ""))}
            aria-label={t("auth.forgot.otpLabel")}
          />
        </div>

        <div
          className={`forgot-countdown ${isExpired ? "forgot-countdown--expired" : ""}`}
          aria-live="polite"
        >
          {isExpired
            ? t("auth.forgot.otpExpiredShort")
            : t("auth.forgot.otpExpiresIn", { time: formatMMSS(expiresInSeconds) })}
        </div>

        <Form.Item className="login-button">
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            loading={loading}
            disabled={!canVerify}
            block
            className="login-submit-button"
          >
            {t("auth.forgot.verifyOtp")}
          </Button>
        </Form.Item>
      </Form>

      <div className="forgot-actions-row">
        <Button type="link" onClick={onBack} style={{ paddingLeft: 0 }}>
          {t("auth.forgot.changeEmail")}
        </Button>
        <Button
          type="link"
          onClick={() => {
            setOtp("");
            onResend();
          }}
          loading={resendLoading}
          disabled={resendInSeconds > 0}
          style={{ paddingRight: 0 }}
        >
          {resendInSeconds > 0
            ? t("auth.forgot.resendIn", { seconds: resendInSeconds })
            : t("auth.forgot.resendOtp")}
        </Button>
      </div>
    </>
  );
};

export default OtpStep;
