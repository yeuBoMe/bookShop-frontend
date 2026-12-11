import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, FloatButton, Spin, App, Tag } from "antd";
import { MessageOutlined, SendOutlined, CloseOutlined } from "@ant-design/icons";
import { chatbotAPI } from "@/services/api.service";
import { useCurrentApp } from "@/components/context/app.context";
import { useNavigate, Link } from "react-router-dom";
import { useAddToCart } from "@/hooks/use-add-to-cart";
import "@/styles/chatbot.scss";

interface ChatBookSummary {
    id: number;
    name: string;
    author?: string;
    price?: number;
    quantity?: number;
    image?: string;
    averageStars?: number;
    soldCount?: number;
}

interface Message {
    from: "user" | "bot";
    text: string;
    intent?: string;
    books?: ChatBookSummary[];
    isError?: boolean;
    retryText?: string;
}

const CHAT_STORAGE_KEY = "bookshop_chat_history";

const ChatbotPopup = () => {
    const { user } = useCurrentApp();
    const navigate = useNavigate();
    const { notification } = App.useApp();
    const addToCart = useAddToCart();

    const { t } = useTranslation();
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const controllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        if (!user?.id) return;

        const saved = localStorage.getItem(CHAT_STORAGE_KEY);
        if (saved) {
            const all = JSON.parse(saved);
            if (all[user.id]) {
                setMessages(all[user.id]);
            }
        }
    }, [user?.id]);

    useEffect(() => {
        if (!user?.id || messages.length === 0) return;
        const all = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || "{}");
        all[user.id] = messages;
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(all));
    }, [messages, user?.id]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const handleSend = async (overrideText?: string) => {
        const textToSend = (overrideText ?? input).trim();
        if (!textToSend || loading) return;

        if (!overrideText) {
            setInput("");
            setMessages(prev => [...prev, { from: "user", text: textToSend }]);
        }
        setLoading(true);

        controllerRef.current?.abort();
        const controller = new AbortController();
        controllerRef.current = controller;

        const recentHistory: IChatHistoryItem[] = messages
            .filter(m => !m.isError && m.text.trim().length > 0)
            .slice(-6)
            .map(m => ({
                role: m.from === "user" ? "user" : "assistant",
                content: m.text,
            }));

        try {
            const res = await chatbotAPI(textToSend, recentHistory);
            const data: any = res.data;
            const botReply: string = data?.botMessage ?? data?.message ?? t("bot.fallback");
            const intent: string | undefined = data?.intent;
            const books: ChatBookSummary[] = Array.isArray(data?.books) ? data.books : [];

            setLoading(false);
            setMessages(prev => [...prev, { from: "bot", text: "", intent, books }]);

            let displayed = "";
            for (let i = 0; i < botReply.length; i++) {
                if (controller.signal.aborted) break;
                displayed += botReply[i];
                setMessages(prev => {
                    const copy = [...prev];
                    copy[copy.length - 1] = {
                        from: "bot",
                        text: displayed + (i < botReply.length - 1 ? "▌" : ""),
                        intent,
                        books,
                    };
                    return copy;
                });
                await new Promise(r => setTimeout(r, 15));
            }
        } catch (err: any) {
            setLoading(false);
            if (err.name !== "AbortError") {
                setMessages(prev => [
                    ...prev,
                    { from: "bot", text: t("bot.error"), isError: true, retryText: textToSend },
                ]);
            }
        } finally {
            controllerRef.current = null;
        }
    };

    const handleOpenPopUp = () => {
        if (!user?.id) {
            notification.warning({
                message: t("chat.notLoggedIn"),
                description: t("bot.notLoggedInDesc"),
                placement: "topRight",
            });
            setTimeout(() => navigate("/login"), 1000);
            return;
        }
        setOpen(true);
    };

    return (
        <>
            <FloatButton
                icon={<MessageOutlined />}
                type="primary"
                className="chatbot-trigger"
                onClick={handleOpenPopUp}
            />

            {open && (
                <div className="chatbot-wrapper" onClick={() => setOpen(false)}>
                    <div className="chatbot-backdrop" />
                    <div className="chatbot-container" onClick={e => e.stopPropagation()}>
                        <div className="chatbot-header">
                            <span>BookShop AI</span>
                            <Button
                                type="text"
                                icon={<CloseOutlined />}
                                style={{ color: "white" }}
                                onClick={() => setOpen(false)}
                            />
                        </div>

                        <div className="chatbot-messages">
                            {messages.length === 0 && !loading && (
                                <div className="chatbot-empty">
                                    {t("bot.greeting")} <br />{t("bot.intro")}
                                </div>
                            )}

                            {messages.map((msg, i) => (
                                <div key={i} className={`msg ${msg.from}`}>
                                    <p style={{ whiteSpace: "pre-wrap" }}>{msg.text}</p>
                                    {msg.isError && msg.retryText && (
                                        <Button
                                            size="small"
                                            type="link"
                                            onClick={() => handleSend(msg.retryText)}
                                            style={{ paddingLeft: 0 }}
                                        >
                                            {t("bot.retry", "Thử lại")}
                                        </Button>
                                    )}
                                    {msg.books && msg.books.length > 0 && (
                                        <div className="chatbot-books" style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                                            {msg.intent === "PERSONALIZED_RECOMMENDATION" && (
                                                <Tag color="geekblue" style={{ alignSelf: "flex-start", marginBottom: 2 }}>
                                                    {t("bot.personalizedBadge", "Gợi ý dành riêng cho bạn")}
                                                </Tag>
                                            )}
                                            {msg.books.map(b => (
                                                <div
                                                    key={b.id}
                                                    style={{
                                                        display: "flex",
                                                        gap: 8,
                                                        alignItems: "center",
                                                        padding: 6,
                                                        borderRadius: 6,
                                                        background: "#fff",
                                                        border: "1px solid #f0f0f0",
                                                    }}
                                                >
                                                    {b.image && (
                                                        <img
                                                            src={b.image}
                                                            alt={b.name}
                                                            style={{ width: 40, height: 56, objectFit: "cover", borderRadius: 4 }}
                                                        />
                                                    )}
                                                    <div style={{ flex: 1, minWidth: 0 }}>
                                                        <Link
                                                            to={`/books/${b.id}`}
                                                            style={{ fontWeight: 500, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                                                        >
                                                            {b.name}
                                                        </Link>
                                                        {b.price != null && (
                                                            <span style={{ fontSize: 12, color: "#cf1322" }}>
                                                                {b.price.toLocaleString()} đ
                                                            </span>
                                                        )}
                                                        {b.soldCount != null && (
                                                            <span style={{ fontSize: 11, color: "#595959" }}>
                                                                Đã bán: {b.soldCount}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <Button
                                                        size="small"
                                                        type="primary"
                                                        disabled={(b.quantity ?? 0) <= 0}
                                                        onClick={() => addToCart(b as unknown as IBook, 1)}
                                                    >
                                                        +
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}

                            {loading && (
                                <div className="msg bot">
                                    <Spin size="small" /> {t("bot.thinking")}
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>

                        <div className="chatbot-input">
                            <Input
                                placeholder={t("chat.inputPlaceholder")}
                                value={input}
                                onChange={e => setInput(e.target.value)}
                                onPressEnter={() => handleSend()}
                                disabled={loading}
                                allowClear
                            />
                            <Button
                                type="primary"
                                shape="circle"
                                icon={<SendOutlined />}
                                onClick={() => handleSend()}
                                loading={loading}
                                disabled={!input.trim()}
                            />
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default ChatbotPopup;
