import { useEffect, useState } from "react";
import { Col, Row } from "antd";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  forgotPasswordAPI,
  resetPasswordAPI,
  verifyResetOtpAPI,
} from "@/services/api.service";
import EmailStep from "@/components/auth/forgot-password/EmailStep";
import OtpStep from "@/components/auth/forgot-password/OtpStep";
import ResetStep from "@/components/auth/forgot-password/ResetStep";
import SuccessStep from "@/components/auth/forgot-password/SuccessStep";
import "styles/auth/forgot-password.scss";

type Step = "email" | "otp" | "reset" | "success";

interface ApiErrorShape {
  statusCode?: number;
  message?: string | string[];
}

const ForgotPasswordPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const fromProfile = (location.state as { from?: string } | null)?.from === "profile";

  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState<string>("");
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<number>(0);
  const [resendAvailableAt, setResendAvailableAt] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(false);
  const [resendLoading, setResendLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      setResetToken(null);
    };
  }, []);

  const extractErrorMessage = (err: unknown): string => {
    const apiErr = err as ApiErrorShape | undefined;
    if (apiErr && typeof apiErr.statusCode === "number" && apiErr.statusCode >= 400 && apiErr.statusCode < 500) {
      if (Array.isArray(apiErr.message) && apiErr.message.length > 0) {
        return apiErr.message[0];
      }
      if (typeof apiErr.message === "string" && apiErr.message.trim().length > 0) {
        return apiErr.message;
      }
    }
    return t("auth.forgot.genericError");
  };

  const handleRequestOtp = async (targetEmail: string, isResend = false) => {
    setErrorMessage(null);
    if (isResend) {
      setResendLoading(true);
    } else {
      setLoading(true);
    }

    try {
      const res = await forgotPasswordAPI(targetEmail);
      const otpTtl = res?.data?.otpExpiresInSeconds ?? 300;
      const resendAfter = res?.data?.resendAfterSeconds ?? 60;
      const now = Date.now();

      setEmail(targetEmail);
      setResetToken(null);
      setOtpExpiresAt(now + otpTtl * 1000);
      setResendAvailableAt(now + resendAfter * 1000);
      setStep("otp");
    } catch (err) {
      setErrorMessage(extractErrorMessage(err));
    } finally {
      setLoading(false);
      setResendLoading(false);
    }
  };

  const handleVerifyOtp = async (otp: string) => {
    setErrorMessage(null);
    setLoading(true);

    try {
      const res = await verifyResetOtpAPI(email, otp);
      const token = res?.data?.resetToken;
      if (!token) {
        setErrorMessage(t("auth.forgot.genericError"));
        return;
      }
      setResetToken(token);
      setStep("reset");
    } catch (err) {
      setErrorMessage(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (newPassword: string, confirmPassword: string) => {
    if (!resetToken) {
      setStep("email");
      setErrorMessage(t("auth.forgot.sessionExpired"));
      return;
    }

    setErrorMessage(null);
    setLoading(true);

    try {
      await resetPasswordAPI(resetToken, newPassword, confirmPassword);
      setResetToken(null);
      setStep("success");
    } catch (err) {
      const apiErr = err as ApiErrorShape | undefined;
      const msg = extractErrorMessage(err);
      if (
        apiErr?.statusCode === 400 &&
        typeof apiErr.message === "string" &&
        /hết hạn|expired|phiên|session/i.test(apiErr.message)
      ) {
        setResetToken(null);
        setStep("email");
      }
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleBackToEmail = () => {
    setErrorMessage(null);
    setResetToken(null);
    setStep("email");
  };

  const handleGoLogin = () => {
    setResetToken(null);
    navigate("/login", { replace: true, state: { passwordResetSuccess: true } });
  };

  return (
    <div className="login-page-wrapper">
      <main className="login-main">
        <Row justify="center" className="login-page">
          <Col xs={22} sm={20} md={16} lg={10} xl={8}>
            <div className="login-card forgot-password-card">
              <div className="login-logo">
                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="white">
                  <path d="M20 3H4a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h3l-1 2h2l1-2h6l1 2h2l-1-2h3a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zm-1 13H5V5h14z" />
                </svg>
              </div>

              {step === "email" && (
                <EmailStep
                  initialEmail={email}
                  loading={loading}
                  errorMessage={errorMessage}
                  onSubmit={(val) => handleRequestOtp(val, false)}
                  onBack={fromProfile ? () => navigate(-1) : undefined}
                />
              )}

              {step === "otp" && (
                <OtpStep
                  email={email}
                  otpExpiresAt={otpExpiresAt}
                  resendAvailableAt={resendAvailableAt}
                  loading={loading}
                  resendLoading={resendLoading}
                  errorMessage={errorMessage}
                  onVerify={handleVerifyOtp}
                  onResend={() => handleRequestOtp(email, true)}
                  onBack={handleBackToEmail}
                />
              )}

              {step === "reset" && (
                <ResetStep
                  loading={loading}
                  errorMessage={errorMessage}
                  onSubmit={handleResetPassword}
                />
              )}

              {step === "success" && <SuccessStep onGoLogin={handleGoLogin} />}
            </div>
          </Col>
        </Row>
      </main>

      <footer className="login-footer">
        <span className="footer-copy">{t("auth.copyright")}</span>
        <nav className="footer-links">
          <a href="#">{t("auth.privacy")}</a>
          <a href="#">{t("auth.terms")}</a>
          <a href="#">{t("auth.contact")}</a>
        </nav>
      </footer>
    </div>
  );
};

export default ForgotPasswordPage;
