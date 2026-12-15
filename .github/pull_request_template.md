## Tóm Tắt Thay Đổi

<!-- Mô tả ngắn gọn PR này thay đổi gì và vì sao. Gắn link issue liên quan nếu có. -->
- Đóng #

## Loại Thay Đổi

- [ ] Sửa lỗi (bug fix không làm vỡ tương thích ngược)
- [ ] Tính năng mới (feature mới)
- [ ] Tăng cường bảo mật / cập nhật dependency
- [ ] Tái cấu trúc (refactor) / tối ưu hiệu năng / clean code
- [ ] Tài liệu / CI / DevOps

## Checklist Bảo Mật & Kiến Trúc

- [ ] Không commit secrets, token hay dữ liệu nhạy cảm (PII) vào mã nguồn hoặc log
- [ ] Mọi route `/api/admin/**` thêm mới/chỉnh sửa đều kiểm tra `getCurrentAdmin` / `requireAdmin` + phân quyền RBAC
- [ ] Mọi route `/api/client/account/**` và `/api/client/wishlist/**` đều kiểm tra `getCurrentUser`
- [ ] Các route auth/mutation công khai đã áp dụng `checkRateLimitAsync`
- [ ] Thay đổi schema DB có kèm Prisma migration và phương án triển khai an toàn (nếu có)

## Bằng Chứng Kiểm Chứng

<!-- Dán kết quả chạy lệnh thực tế hoặc ảnh chụp màn hình — không đánh dấu pass nếu chưa chạy thật. -->
- [ ] `npx tsc --noEmit` pass
- [ ] `npm run lint:ci` pass
- [ ] `npm run test:coverage` pass (đạt ngưỡng coverage)
- [ ] `npm run build` pass
- [ ] Đã kiểm thử E2E / smoke test thủ công (mô tả bên dưới)

## Phạm Vi Ảnh Hưởng & Kế Hoạch Rollback

- **Khu vực ảnh hưởng:** <!-- VD: tính giá checkout, quản lý đơn hàng admin, workflow CI -->
- **Các bước rollback:** <!-- VD: revert commit PR; không có migration phá hủy dữ liệu -->
