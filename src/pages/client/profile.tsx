import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Modal, Tabs, Form, Input, Button, Upload, Image, App } from "antd";
import { UserOutlined, LockOutlined, MailOutlined, PhoneOutlined, LoadingOutlined, PlusOutlined } from "@ant-design/icons";
import type { FormProps, GetProp, UploadFile, UploadProps } from "antd";
import { v4 as uuidv4 } from 'uuid';
import "styles/client/profile.scss";
import { useCurrentApp } from "@/components/context/app.context";
import {
    deleteUserAvatarInCloudAPI,
    updateUserAPI,
    updateUserAvatarToCloudAPI,
    updateUserPasswordAPI
} from "@/services/api.service";

interface InfoValues {
    email: string;
    fullName: string;
    phone: string;
    avatar: UploadFile[];
}

interface PasswordValues {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
}

type FileType = Parameters<GetProp<UploadProps, 'beforeUpload'>>[0];

const getBase64 = (file: FileType): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = (error) => reject(error);
    });

const ProfilePage = () => {
    const { user, setUser } = useCurrentApp();
    const { notification, message } = App.useApp();

    const { t } = useTranslation();
    const navigate = useNavigate();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [activeTab, setActiveTab] = useState("1");

    const [infoForm] = Form.useForm<InfoValues>();
    const [passwordForm] = Form.useForm<PasswordValues>();

    const [imageLoading, setImageLoading] = useState<boolean>(false);
    const [fileList, setFileList] = useState<UploadFile[]>([]);

    const [deletedImage, setDeletedImage] = useState<string>("");

    const [previewOpen, setPreviewOpen] = useState<boolean>(false);
    const [previewImage, setPreviewImage] = useState('');

    const [isUpdateInfoLoading, setIsUpdateInfoLoading] = useState<boolean>(false);
    const [isUpdatePassLoading, setIsUpdatePassLoading] = useState<boolean>(false);

    const baseImageUrl = import.meta.env.VITE_IMAGE_URL || "https://res.cloudinary.com/dvglvfask/image/upload";
    const urlAvatar = user?.avatar ? `${baseImageUrl}/${user.avatar}` : '';

    useEffect(() => {
        if (isModalOpen === true && user && user.id) {
            const avatarFile = user.avatar
                ? [
                    {
                        uid: uuidv4(),
                        name: user.avatar,
                        status: "done" as const,
                        url: urlAvatar,
                    },
                ]
                : [];

            setFileList(avatarFile);
            setDeletedImage("");

            infoForm.setFieldsValue({
                email: user.email,
                fullName: user.fullName,
                phone: user.phone,
                avatar: avatarFile,
            });
        } else {
            setDeletedImage("");
            setFileList([]);
        }
    }, [isModalOpen, user]);

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setActiveTab("1");
        infoForm.resetFields();
        passwordForm.resetFields();
        setFileList([]);
        setDeletedImage("");
    };

    const handleUpdateInfo: FormProps<InfoValues>['onFinish'] = async (values) => {
        console.log('Success:', values);
        if (!user) return;

        try {
            setIsUpdateInfoLoading(true);
            const { fullName, phone } = values;

            if (deletedImage) {
                try {
                    setImageLoading(true);
                    await deleteUserAvatarInCloudAPI(user.id, deletedImage);
                    console.log(`Deleted ${deletedImage.length} image`);
                } catch (error: any) {
                    console.error('Check error delete image >>> ', error);
                    message.warning(t("profile.deleteImageFail"));
                }
            }

            let updatedAvatar: string | undefined = user.avatar;
            const newAvatar = fileList.length > 0 && fileList[0].originFileObj;

            if (newAvatar) {
                try {
                    setImageLoading(true);
                    const updateUserAvatarToCloudResponse = await updateUserAvatarToCloudAPI(user.id, newAvatar);
                    if (updateUserAvatarToCloudResponse.data) {
                        updatedAvatar = updateUserAvatarToCloudResponse.data.avatar;
                    }
                } catch (error: any) {
                    console.error('Check error update image >>> ', error);
                    message.error(t("profile.uploadImageFail"));
                    throw error;
                }
            }

            const updateUserResponse = await updateUserAPI(user.id, fullName, phone);
            await new Promise((resolve) => setTimeout(resolve, 2000));
            if (updateUserResponse.data) {
                setUser({
                    ...user!,
                    fullName,
                    phone,
                    avatar: updatedAvatar
                });

                message.success(t("profile.updateSuccess"));
                handleCloseModal();
            }
        } catch (error: any) {
            notification.error({
                message: t("common.error"),
                description: error?.message || "An error happens when updating user",
                duration: 5,
                placement: "topRight",
            });
            console.log("Check error update user >>> ", error.message);
        } finally {
            setIsUpdateInfoLoading(false);
            setImageLoading(false);
        }
    };

    const handleUpdatePassword: FormProps<PasswordValues>['onFinish'] = async (values) => {
        console.log("Đổi mật khẩu:", values);
        if (!user) return;

        try {
            setIsUpdatePassLoading(true);
            const { currentPassword, newPassword, confirmPassword } = values;

            const updateUserPasswordResponse = await updateUserPasswordAPI(
                user.id,
                currentPassword,
                newPassword,
                confirmPassword
            );

            await new Promise((resolve) => setTimeout(resolve, 2000));

            if (updateUserPasswordResponse.data) {
                message.success(t("profile.passwordChanged"));
                handleCloseModal();
            }
        } catch (error: any) {
            notification.error({
                message: t("common.error"),
                description: error?.message || "An error happens when updating password",
                duration: 5,
                placement: "topRight",
            });
            console.log("Check error update user password >>> ", error.message);
        } finally {
            setIsUpdatePassLoading(false);
        }
    };

    const handlePreview = async (file: UploadFile) => {
        if (!file.url && !file.preview) {
            file.preview = await getBase64(file.originFileObj as FileType);
        }
        setPreviewImage(file.url || (file.preview as string));
        setPreviewOpen(true);
    };

    const handleRemove = (file: UploadFile) => {
        if (file.url && file.name) {
            setDeletedImage(file.name);
            console.log('Đã đánh dấu xóa ảnh:', file.name);
        }
        setFileList(prevList => prevList.filter(item => item.uid !== file.uid));
        return true;
    };

    const beforeUpload = (file: FileType) => {
        const isJpgOrPng = file.type === 'image/jpeg' || file.type === 'image/png';
        if (!isJpgOrPng) message.error(t("admin.msg.imageTypeInvalid"));
        const isLt2M = file.size / 1024 / 1024 < 2;
        if (!isLt2M) message.error(t("admin.msg.imageTooLarge"));
        return isJpgOrPng && isLt2M || Upload.LIST_IGNORE;
    };

    const handleChange: UploadProps['onChange'] = ({ fileList: newFileList }) =>
        setFileList(newFileList);

    const normFile = (e: any) => {
        if (Array.isArray(e)) return e;
        return e && e.fileList;
    };

    const tabItems = [
        {
            key: "1",
            label: t("profile.tabInfo"),
            children: (
                <div className="profile-tab-content">
                    <Form
                        form={infoForm}
                        layout="vertical"
                        onFinish={handleUpdateInfo}
                        className="profile-form"
                    >
                        <div className="profile-avatar-section">
                            <Form.Item<InfoValues>
                                label={t("field.avatar")}
                                name="avatar"
                                valuePropName="fileList"
                                getValueFromEvent={normFile}
                            >
                                <Upload
                                    action="https://660d2bd96ddfa2943b33731c.mockapi.io/api/upload"
                                    listType="picture-circle"
                                    fileList={fileList}
                                    onPreview={handlePreview}
                                    onChange={handleChange}
                                    onRemove={handleRemove}
                                    beforeUpload={beforeUpload}
                                    maxCount={1}
                                >
                                    {imageLoading ? (
                                        <LoadingOutlined />
                                    ) : (
                                        <button style={{ border: 0, background: 'none' }} type="button">
                                            <PlusOutlined />
                                            <div style={{ marginTop: 8 }}>{t("admin.form.upload")}</div>
                                        </button>
                                    )}
                                </Upload>
                            </Form.Item>
                            {previewImage && (
                                <Image
                                    wrapperStyle={{ display: 'none' }}
                                    preview={{
                                        visible: previewOpen,
                                        onVisibleChange: (visible) => setPreviewOpen(visible),
                                        afterOpenChange: (visible) => !visible && setPreviewImage(''),
                                    }}
                                    src={previewImage}
                                />
                            )}
                        </div>

                        <Form.Item<InfoValues>
                            label={t("field.email")}
                            name="email"
                            rules={[
                                { required: true, message: t("validate.required", { field: t("field.email") }) },
                                { type: "email", message: t("validate.emailInvalidShort") }
                            ]}
                        >
                            <Input prefix={<MailOutlined />} size="large" disabled />
                        </Form.Item>

                        <Form.Item<InfoValues>
                            label={t("profile.displayName")}
                            name="fullName"
                            rules={[{ required: true, message: t("validate.required", { field: t("profile.displayName") }) }]}
                        >
                            <Input prefix={<UserOutlined />} size="large" />
                        </Form.Item>

                        <Form.Item<InfoValues>
                            label={t("field.phone")}
                            name="phone"
                            rules={[
                                { required: true, message: t("validate.required", { field: t("field.phone") }) },
                                { pattern: /^[0-9]{10}$/, message: t("validate.phoneInvalidShort") }
                            ]}
                        >
                            <Input prefix={<PhoneOutlined />} size="large" />
                        </Form.Item>

                        <Form.Item className="form-actions">
                            <Button
                                type="primary"
                                htmlType="submit"
                                size="large"
                                block
                                loading={isUpdateInfoLoading}
                            >
                                {t("common.update")}
                            </Button>
                        </Form.Item>
                    </Form>
                </div>
            )
        },
        {
            key: "2",
            label: t("profile.tabPassword"),
            children: (
                <div className="profile-tab-content">
                    <Form
                        form={passwordForm}
                        layout="vertical"
                        onFinish={handleUpdatePassword}
                        className="profile-form"
                    >
                        <div style={{ textAlign: "right", marginTop: -12, marginBottom: 12 }}>
                            <Button
                                type="link"
                                size="small"
                                style={{ padding: 0 }}
                                onClick={() => {
                                    handleCloseModal();
                                    navigate("/forgot-password", { state: { from: "profile" } });
                                }}
                            >
                                {t("auth.forgot.link")}
                            </Button>
                        </div>

                        <Form.Item<PasswordValues>
                            label={t("profile.currentPassword")}
                            name="currentPassword"
                            rules={[{ required: true, message: t("validate.required", { field: t("profile.currentPassword") }) }]}
                        >
                            <Input.Password
                                prefix={<LockOutlined />}
                                placeholder={t("profile.currentPasswordPlaceholder")}
                                size="large"
                            />
                        </Form.Item>

                        <Form.Item<PasswordValues>
                            label={t("profile.newPassword")}
                            name="newPassword"
                            rules={[
                                { required: true, message: t("validate.required", { field: t("profile.newPassword") }) },
                                { min: 6, message: t("validate.minLength", { field: t("field.password"), min: 6 }) }
                            ]}
                        >
                            <Input.Password
                                prefix={<LockOutlined />}
                                placeholder={t("profile.newPasswordPlaceholder")}
                                size="large"
                            />
                        </Form.Item>

                        <Form.Item<PasswordValues>
                            label={t("profile.confirmPassword")}
                            name="confirmPassword"
                            rules={[
                                { required: true, message: t("profile.confirmRequired") },
                            ]}
                        >
                            <Input.Password
                                prefix={<LockOutlined />}
                                placeholder={t("profile.confirmPasswordPlaceholder")}
                                size="large"
                            />
                        </Form.Item>

                        <Form.Item className="form-actions">
                            <Button
                                type="primary"
                                htmlType="submit"
                                size="large"
                                block
                                loading={isUpdatePassLoading}
                            >
                                {t("profile.tabPassword")}
                            </Button>
                        </Form.Item>
                    </Form>
                </div>
            )
        }
    ];

    return (
        <div className="profile-page">
            <div className="profile-container">
                <h1 className="profile-title">{t("profile.title")}</h1>
                <p className="profile-subtitle">{t("profile.subtitle")}</p>
                <Button type="primary" size="large" onClick={() => setIsModalOpen(true)}>
                    {t("profile.manage")}
                </Button>
            </div>

            <Modal
                title={t("profile.manage")}
                open={isModalOpen}
                onCancel={handleCloseModal}
                footer={null}
                width={700}
                className="profile-modal"
                centered
            >
                <Tabs
                    activeKey={activeTab}
                    onChange={setActiveTab}
                    items={tabItems}
                    className="profile-tabs"
                />
            </Modal>
        </div>
    );
};

export default ProfilePage;