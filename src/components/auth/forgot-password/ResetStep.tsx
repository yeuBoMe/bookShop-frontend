import { Alert, Button, Form, Input } from "antd";
import type { FormProps } from "antd";
import { useTranslation } from "react-i18next";

interface ResetStepValues {
  newPassword: string;
  confirmPassword: string;
}

interface ResetStepProps {
  loading: boolean;
  errorMessage: string | null;
  onSubmit: (newPassword: string, confirmPassword: string) => void;
}

const textEncoder = new TextEncoder();

const ResetStep = ({ loading, errorMessage, onSubmit }: ResetStepProps) => {
  const { t } = useTranslation();
  const [form] = Form.useForm<ResetStepValues>();

  const handleFinish: FormProps<ResetStepValues>["onFinish"] = (values) => {
    onSubmit(values.newPassword, values.confirmPassword);
  };

  return (
    <>
      <h1 className="login-title">{t("auth.forgot.resetTitle")}</h1>
      <p className="login-subtitle">{t("auth.forgot.resetSubtitle")}</p>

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
        onFinish={handleFinish}
        autoComplete="off"
      >
        <Form.Item<ResetStepValues>
          label={t("auth.forgot.newPassword")}
          name="newPassword"
          rules={[
            { required: true, message: t("validate.required", { field: t("auth.forgot.newPassword") }) },
            {
              validator: (_, value?: string) => {
                if (!value) return Promise.resolve();
                const bytes = textEncoder.encode(value).length;
                if (bytes < 8 || bytes > 72) {
                  return Promise.reject(new Error(t("auth.forgot.passwordSize")));
                }
                if (!/\p{L}/u.test(value) || !/\d/.test(value)) {
                  return Promise.reject(new Error(t("auth.forgot.passwordPolicy")));
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input.Password
            size="large"
            autoFocus
            placeholder="••••••••"
            aria-label={t("auth.forgot.newPassword")}
          />
        </Form.Item>

        <Form.Item<ResetStepValues>
          label={t("auth.forgot.confirmPassword")}
          name="confirmPassword"
          dependencies={["newPassword"]}
          rules={[
            { required: true, message: t("validate.required", { field: t("auth.forgot.confirmPassword") }) },
            ({ getFieldValue }) => ({
              validator(_, value?: string) {
                if (!value || getFieldValue("newPassword") === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error(t("auth.forgot.confirmMismatch")));
              },
            }),
          ]}
        >
          <Input.Password
            size="large"
            placeholder="••••••••"
            aria-label={t("auth.forgot.confirmPassword")}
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
            {t("auth.forgot.submitReset")}
          </Button>
        </Form.Item>
      </Form>
    </>
  );
};

export default ResetStep;
