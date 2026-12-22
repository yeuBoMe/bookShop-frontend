import { useEffect, useState } from 'react';
import type { FormProps } from 'antd';
import { useTranslation } from "react-i18next";
import { Alert, App, Button, Col, Divider, Form, Input, Row } from 'antd';
import "styles/auth/login.scss";
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { loginAPI } from '@/services/api.service';
import { useCurrentApp } from '@/components/context/app.context';

interface LoginValues {
  username: string;
  password: string;
};

const LoginPage = () => {
  const { setUser, setIsAuthenticated } = useCurrentApp();
  const [form] = Form.useForm<LoginValues>();

  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { notification, message } = App.useApp();

  const [lockDeadline, setLockDeadline] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  useEffect(() => {
    const state = location.state as { passwordResetSuccess?: boolean } | null;
    if (state?.passwordResetSuccess) {
      setLockDeadline(null);
      setRemainingSeconds(0);
      message.success(t("auth.forgot.resetSuccessToast"));
      navigate(location.pathname + location.search, { replace: true, state: {} });
    }
  }, [location, message, navigate, t]);

  useEffect(() => {
    if (!lockDeadline) {
      setRemainingSeconds(0);
      return;
    }

    const updateRemaining = () => {
      const seconds = Math.max(0, Math.ceil((lockDeadline - Date.now()) / 1000));
      setRemainingSeconds(seconds);
      if (seconds === 0) {
        setLockDeadline(null);
      }
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(timer);
  }, [lockDeadline]);

  const formatCountdown = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const isLocked = lockDeadline !== null && remainingSeconds > 0;
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState<boolean>(false);
  const baseBackendUrl = import.meta.env.VITE_BACKEND_URL || 'https://bookshop-backend-1-f4d9.onrender.com';

  const handleValuesChange: FormProps<LoginValues>['onValuesChange'] = (changedValues) => {
    if (Object.prototype.hasOwnProperty.call(changedValues, 'username') && lockDeadline !== null) {
      setLockDeadline(null);
      setRemainingSeconds(0);
    }
  };

  const handleLoginRequest: FormProps<LoginValues>['onFinish'] = async (values) => {
    if (isLocked) return;
    try {
      setIsLoading(true);
      const loginResponse = await loginAPI(values.username, values.password);

      if (loginResponse?.data) {
        setLockDeadline(null);
        setRemainingSeconds(0);
        localStorage.setItem("access_token", loginResponse.data.access_token);

        const mappedILoginToIUser: IUser = {
          id: loginResponse.data.user.id,
          fullName: loginResponse.data.user.name,
          email: loginResponse.data.user.email,
          avatar: loginResponse.data.user.avatar || "",
          phone: loginResponse.data.user.phone || "",
          role: loginResponse.data.user.role,
        };
        setUser(mappedILoginToIUser);
        setIsAuthenticated(true);

        message.success(t("auth.loginSuccess"));

        // Ưu tiên quay lại trang người dùng đang muốn vào trước khi bị chặn
        const userRole = mappedILoginToIUser.role?.name;
        const requestedPath = searchParams.get("redirect");
        const defaultPath = userRole === "ADMIN" ? "/admin" : "/";

        // Chỉ nhận đường dẫn nội bộ, tránh open-redirect ra domain ngoài
        const redirectPath =
          requestedPath && requestedPath.startsWith("/") && !requestedPath.startsWith("//")
            ? requestedPath
            : defaultPath;

        navigate(redirectPath, { replace: true });
      }
    } catch (error) {
      const apiError = error as Partial<IBackendRes<ILoginThrottleData>> | undefined;
      const statusCode = Number(apiError?.statusCode);
      const retryAfterSeconds = Number(apiError?.data?.retryAfterSeconds);

      if (statusCode === 429 && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
        setLockDeadline(Date.now() + Math.ceil(retryAfterSeconds) * 1000);
        setRemainingSeconds(Math.ceil(retryAfterSeconds));
      } else if (statusCode === 401) {
        notification.error({
          message: t("auth.loginFailed"),
          description: t("auth.loginFailedDesc"),
          duration: 5,
          placement: 'topRight'
        });
      } else {
        notification.error({
          message: t("auth.loginFailed"),
          description: t("auth.genericError"),
          duration: 5,
          placement: 'topRight'
        });
      }
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    setIsGoogleLoading(true);
    window.location.href = `${baseBackendUrl}/api/v1/auth/login/google`;
  };

  return (
    <div className="login-page-wrapper">
      <main className="login-main">
        <Row justify={"center"} className="login-page">
          <Col xs={22} sm={20} md={16} lg={10} xl={8}>
            <div className="login-card">

              <div className="login-logo">
                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="white">
                  <path d="M20 3H4a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h3l-1 2h2l1-2h6l1 2h2l-1-2h3a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1zm-1 13H5V5h14z" />
                </svg>
              </div>

              <h1 className="login-title">{t("auth.loginTitle")}</h1>
              <p className="login-subtitle">{t("auth.loginSubtitle")}</p>

              {isLocked && (
                <Alert
                  type="warning"
                  showIcon
                  role="alert"
                  style={{ marginBottom: 16 }}
                  message={t("auth.lock.title")}
                  description={
                    <div>
                      <div>{t("auth.lock.description")}</div>
                      <div style={{ marginTop: 8, fontWeight: 600 }} aria-live="off">
                        {t("auth.lock.countdown")}: {formatCountdown(remainingSeconds)}
                      </div>
                      <div style={{ marginTop: 8 }}>
                        <Link to="/forgot-password" style={{ fontWeight: 600 }}>
                          {t("auth.lock.resetNow")}
                        </Link>
                      </div>
                    </div>
                  }
                />
              )}

              <Form
                name="basic"
                layout="vertical"
                form={form}
                onFinish={handleLoginRequest}
                onValuesChange={handleValuesChange}
                autoComplete="off"
              >
                <Form.Item<LoginValues>
                  label={t("field.email")}
                  name="username"
                  rules={[
                    { required: true, message: t("validate.required", { field: t("field.email") }) },
                    { max: 150, message: t("validate.maxLength", { field: t("field.email"), max: 150 }) },
                    {
                      pattern: /^[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z]{2,6}$/,
                      message: t("validate.emailInvalid")
                    }
                  ]}
                >
                  <Input size="large" placeholder={t("auth.emailPlaceholder")} />
                </Form.Item>

                <Form.Item<LoginValues>
                  label={t("field.password")}
                  name="password"
                  rules={[
                    { required: true, message: t("validate.required", { field: t("field.password") }) },
                    { min: 6, message: t("validate.minLength", { field: t("field.password"), min: 6 }) }
                  ]}
                >
                  <Input.Password size="large" placeholder="••••••••" />
                </Form.Item>

                <div style={{ textAlign: 'right', marginTop: -12, marginBottom: 16 }}>
                  <Link to="/forgot-password">{t("auth.forgot.link")}</Link>
                </div>

                <Form.Item className="login-button">
                  <div className="login-buttons-wrapper">
                    <Button
                      type="primary"
                      htmlType="submit"
                      loading={isLoading}
                      disabled={isLocked}
                      size="large"
                      className="login-submit-button"
                    >
                      {t("auth.login")}
                    </Button>
                    <Button
                      loading={isGoogleLoading}
                      onClick={handleGoogleLogin}
                      size="large"
                      className="google-login-button"
                      icon={
                        <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
                          <g fill="none" fillRule="evenodd">
                            <path d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4" />
                            <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853" />
                            <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05" />
                            <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335" />
                          </g>
                        </svg>
                      }
                    />
                  </div>
                </Form.Item>
              </Form>

              <Divider>{t("auth.or")}</Divider>

              <div className="login-register-link">
                {t("auth.noAccount")}
                <Link to={"/register"}> {t("auth.register")}</Link>
              </div>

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

export default LoginPage;