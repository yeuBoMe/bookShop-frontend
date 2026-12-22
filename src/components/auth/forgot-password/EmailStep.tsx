import { Alert, Button, Form, Input } from "antd";
import type { FormProps } from "antd";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

interface EmailStepValues {
  email: string;
}

interface EmailStepProps {
  initialEmail: string;
  loading: boolean;
  errorMessage: string | null;
  onSubmit: (email: string) => void;
  onBack?: () => void;
}

const EmailStep = ({ initialEmail, loading, errorMessage, onSubmit, onBack }: EmailStepProps) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<EmailStepValues>();

  const handleFinish: FormProps<EmailStepValues>["onFinish"] = (values) => {
    onSubmit(values.email.trim());
  };

  return (
    <>
      <h1 className="login-title">{t("auth.forgot.emailTitle")}</h1>
      <p className="login-subtitle">{t("auth.forgot.emailSubtitle")}</p>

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

      <Form
        form={form}
        layout="vertical"
        initialValues={{ email: initialEmail }}
        onFinish={handleFinish}
        autoComplete="off"
      >
        <Form.Item<EmailStepValues>
          label={t("field.email")}
          name="email"
          rules={[
            { required: true, message: t("validate.required", { field: t("field.email") }) },
            { max: 150, message: t("validate.maxLength", { field: t("field.email"), max: 150 }) },
            { type: "email", message: t("validate.emailInvalid") },
          ]}
        >
          <Input
            size="large"
            autoFocus
            inputMode="email"
            placeholder={t("auth.emailPlaceholder")}
            aria-label={t("field.email")}
          />
        </Form.Item>

        <Form.Item className="login-button">
          <Button
            type="primary"
            htmlType="submit"
            size="large"
            loading={loading}
            block
            className="login-submit-button"
          >
            {t("auth.forgot.sendOtp")}
          </Button>
        </Form.Item>
      </Form>

      <div className="login-register-link">
        {onBack ? (
          <a
            href="#back"
            onClick={(e) => {
              e.preventDefault();
              onBack();
            }}
          >
            {t("auth.forgot.back")}
          </a>
        ) : (
          <Link to="/login">{t("auth.forgot.backToLogin")}</Link>
        )}
      </div>
    </>
  );
};

export default EmailStep;
