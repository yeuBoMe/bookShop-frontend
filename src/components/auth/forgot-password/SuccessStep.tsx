import { Button, Result } from "antd";
import { useTranslation } from "react-i18next";

interface SuccessStepProps {
  onGoLogin: () => void;
}

const SuccessStep = ({ onGoLogin }: SuccessStepProps) => {
  const { t } = useTranslation();

  return (
    <div className="forgot-success-box">
      <Result
        status="success"
        title={t("auth.forgot.successTitle")}
        subTitle={t("auth.forgot.successSubtitle")}
        extra={
          <Button
            type="primary"
            size="large"
            onClick={onGoLogin}
            className="login-submit-button"
          >
            {t("auth.forgot.goToLogin")}
          </Button>
        }
      />
    </div>
  );
};

export default SuccessStep;
