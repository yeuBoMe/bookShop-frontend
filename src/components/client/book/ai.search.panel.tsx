import { useState } from "react";
import { Input, Button, Tag, Space, Card, Row, Col, Rate, Empty, Spin, InputNumber, Divider, App } from "antd";
import { RobotOutlined, SearchOutlined, ShoppingCartOutlined, StarFilled, EditOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
    aiSearchBooksAPI,
    getSimilarBooksAPI,
    type IExtractedSearchFilters,
} from "@/services/api.service";
import { formatPrice, getBookImageUrl } from "@/services/helper";
import { useAddToCart } from "@/hooks/use-add-to-cart";

const AiSearchPanel = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { notification } = App.useApp();
    const addBookToCart = useAddToCart();

    const [query, setQuery] = useState("");
    const [loading, setLoading] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [books, setBooks] = useState<IBook[]>([]);
    const [detectedFilters, setDetectedFilters] = useState<IExtractedSearchFilters | null>(null);
    const [similarBooks, setSimilarBooks] = useState<IBookRecommendation[]>([]);
    const [similarLoading, setSimilarLoading] = useState(false);
    const [selectedBookName, setSelectedBookName] = useState<string>("");
    const [editingFilters, setEditingFilters] = useState(false);

    const runAiSearch = async (overrideFilters?: Partial<IExtractedSearchFilters>) => {
        const trimmed = query.trim();
        if (!trimmed) return;

        setLoading(true);
        setHasSearched(true);
        try {
            const payload = {
                query: trimmed,
                category: overrideFilters?.category ?? undefined,
                author: overrideFilters?.author ?? undefined,
                minPrice: overrideFilters?.minPrice ?? undefined,
                maxPrice: overrideFilters?.maxPrice ?? undefined,
                minStars: overrideFilters?.minStars ?? undefined,
                limit: 12,
            };
            const res = await aiSearchBooksAPI(payload);
            const data = res.data;
            if (data) {
                setBooks(data.books || []);
                setDetectedFilters(data.detectedFilters || null);
                setSimilarBooks(data.similarBooks || []);
                if (data.books && data.books.length > 0) {
                    setSelectedBookName(data.books[0].name);
                } else {
                    setSelectedBookName("");
                }
            }
        } catch (err: any) {
            notification.error({
                message: t("book.aiSearchError", "Tìm kiếm thông minh thất bại"),
                description: err?.message || "Vui lòng thử lại sau.",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveFilter = (key: keyof IExtractedSearchFilters) => {
        if (!detectedFilters) return;
        const next: IExtractedSearchFilters = { ...detectedFilters, [key]: null };
        setDetectedFilters(next);
        runAiSearch(next);
    };

    const handleLoadSimilar = async (book: IBook) => {
        setSimilarLoading(true);
        setSelectedBookName(book.name);
        try {
            const res = await getSimilarBooksAPI(book.id, 5);
            setSimilarBooks(res.data || []);
        } catch {
            setSimilarBooks([]);
        } finally {
            setSimilarLoading(false);
        }
    };

    return (
        <div style={{ padding: "16px 0" }}>
            <Space.Compact style={{ width: "100%", marginBottom: 12 }}>
                <Input
                    size="large"
                    prefix={<RobotOutlined style={{ color: "#1677ff" }} />}
                    placeholder={t(
                        "book.aiSearchPlaceholder",
                        "Nhập nhu cầu tự nhiên, VD: tìm sách lập trình giá dưới 200k đánh giá từ 4 sao..."
                    )}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onPressEnter={() => runAiSearch()}
                    allowClear
                />
                <Button
                    type="primary"
                    size="large"
                    icon={<SearchOutlined />}
                    loading={loading}
                    onClick={() => runAiSearch()}
                >
                    {t("book.aiSearchBtn", "Tìm bằng AI")}
                </Button>
            </Space.Compact>

            {detectedFilters && (
                <div style={{ marginBottom: 16 }}>
                    <Space wrap align="center">
                        <span style={{ fontSize: 13, color: "#666" }}>
                            {t("book.detectedFilters", "Bộ lọc AI nhận diện:")}
                        </span>
                        {detectedFilters.category && (
                            <Tag closable color="blue" onClose={() => handleRemoveFilter("category")}>
                                Thể loại: {detectedFilters.category}
                            </Tag>
                        )}
                        {detectedFilters.author && (
                            <Tag closable color="purple" onClose={() => handleRemoveFilter("author")}>
                                Tác giả: {detectedFilters.author}
                            </Tag>
                        )}
                        {detectedFilters.minPrice != null && (
                            <Tag closable color="green" onClose={() => handleRemoveFilter("minPrice")}>
                                Giá từ: {formatPrice(detectedFilters.minPrice)}
                            </Tag>
                        )}
                        {detectedFilters.maxPrice != null && (
                            <Tag closable color="green" onClose={() => handleRemoveFilter("maxPrice")}>
                                Giá đến: {formatPrice(detectedFilters.maxPrice)}
                            </Tag>
                        )}
                        {detectedFilters.minStars != null && (
                            <Tag closable color="gold" onClose={() => handleRemoveFilter("minStars")}>
                                Từ {detectedFilters.minStars} <StarFilled />
                            </Tag>
                        )}
                        <Button
                            type="link"
                            size="small"
                            icon={<EditOutlined />}
                            onClick={() => setEditingFilters((v) => !v)}
                        >
                            {editingFilters ? "Ẩn chỉnh sửa" : "Chỉnh bộ lọc"}
                        </Button>
                    </Space>

                    {editingFilters && (
                        <div style={{ marginTop: 10, padding: 12, background: "#fafafa", borderRadius: 8 }}>
                            <Space wrap>
                                <Input
                                    placeholder="Thể loại"
                                    style={{ width: 150 }}
                                    value={detectedFilters.category ?? ""}
                                    onChange={(e) =>
                                        setDetectedFilters({ ...detectedFilters, category: e.target.value || null })
                                    }
                                />
                                <InputNumber
                                    placeholder="Giá tối thiểu"
                                    style={{ width: 140 }}
                                    min={0}
                                    value={detectedFilters.minPrice ?? undefined}
                                    onChange={(val) =>
                                        setDetectedFilters({ ...detectedFilters, minPrice: val ?? null })
                                    }
                                />
                                <InputNumber
                                    placeholder="Giá tối đa"
                                    style={{ width: 140 }}
                                    min={0}
                                    value={detectedFilters.maxPrice ?? undefined}
                                    onChange={(val) =>
                                        setDetectedFilters({ ...detectedFilters, maxPrice: val ?? null })
                                    }
                                />
                                <InputNumber
                                    placeholder="Sao tối thiểu"
                                    style={{ width: 130 }}
                                    min={0}
                                    max={5}
                                    step={0.5}
                                    value={detectedFilters.minStars ?? undefined}
                                    onChange={(val) =>
                                        setDetectedFilters({ ...detectedFilters, minStars: val ?? null })
                                    }
                                />
                                <Button type="primary" onClick={() => runAiSearch(detectedFilters)}>
                                    Áp dụng
                                </Button>
                            </Space>
                        </div>
                    )}
                </div>
            )}

            <Spin spinning={loading}>
                {hasSearched && books.length === 0 && !loading ? (
                    <Empty description={t("book.noBooksFound", "Không tìm thấy sách phù hợp")} />
                ) : (
                    <Row gutter={[16, 16]}>
                        {books.map((book) => (
                            <Col xs={12} sm={8} md={6} key={book.id}>
                                <Card
                                    hoverable
                                    cover={
                                        <img
                                            alt={book.name}
                                            src={getBookImageUrl(book.images)}
                                            style={{ height: 200, objectFit: "cover", cursor: "pointer" }}
                                            onClick={() => navigate(`/book/${book.id}`)}
                                        />
                                    }
                                    actions={[
                                        <Button
                                            key="similar"
                                            type="link"
                                            size="small"
                                            onClick={() => handleLoadSimilar(book)}
                                        >
                                            Sách tương tự
                                        </Button>,
                                        <Button
                                            key="cart"
                                            type="text"
                                            size="small"
                                            icon={<ShoppingCartOutlined />}
                                            onClick={() => addBookToCart(book, 1)}
                                        />,
                                    ]}
                                >
                                    <Card.Meta
                                        title={
                                            <span
                                                style={{ cursor: "pointer" }}
                                                onClick={() => navigate(`/book/${book.id}`)}
                                            >
                                                {book.name}
                                            </span>
                                        }
                                        description={
                                            <div>
                                                <div style={{ color: "#ee4d2d", fontWeight: 600 }}>
                                                    {formatPrice(book.price)}
                                                </div>
                                                <Rate
                                                    disabled
                                                    allowHalf
                                                    value={book.averageStars ?? 0}
                                                    style={{ fontSize: 12 }}
                                                />
                                            </div>
                                        }
                                    />
                                </Card>
                            </Col>
                        ))}
                    </Row>
                )}
            </Spin>

            {(similarBooks.length > 0 || similarLoading) && (
                <>
                    <Divider orientation="left">
                        {t("book.similarBooks", "Sách tương tự")}
                        {selectedBookName ? ` (${selectedBookName})` : ""}
                    </Divider>
                    <Spin spinning={similarLoading}>
                        <Row gutter={[16, 16]}>
                            {similarBooks.map((rec) => (
                                <Col xs={12} sm={8} md={6} key={rec.book.id}>
                                    <Card
                                        hoverable
                                        size="small"
                                        onClick={() => navigate(`/book/${rec.book.id}`)}
                                        cover={
                                            <img
                                                alt={rec.book.name}
                                                src={getBookImageUrl(rec.book.images)}
                                                style={{ height: 160, objectFit: "cover" }}
                                            />
                                        }
                                    >
                                        <Card.Meta
                                            title={rec.book.name}
                                            description={
                                                <span style={{ color: "#ee4d2d", fontWeight: 600 }}>
                                                    {formatPrice(rec.book.price)}
                                                </span>
                                            }
                                        />
                                    </Card>
                                </Col>
                            ))}
                        </Row>
                    </Spin>
                </>
            )}
        </div>
    );
};

export default AiSearchPanel;
