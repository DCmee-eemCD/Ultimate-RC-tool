// Isolated Vietnamese ToS, disclaimer & GPL-3.0 license tab for the main settings console.
const HUB_VER = __HUB_VER__;

export function mountLicenseUI({appendSectionHtml}) {
  appendSectionHtml('license', `
<h4>Không phải công cụ gian lận</h4>
<p class="rc-license-text"><strong>Ultimate RC tools không phải là công cụ gian lận</strong> và không được thiết kế để hỗ trợ, khuyến khích hay tiếp tay cho bất kỳ hành vi gian lận học tập, thi cử nào.</p>

<h4>Mục đích sử dụng</h4>
<ul class="rc-license-list">
  <li><strong>Kiểm tra bảo mật (Security check):</strong> Hỗ trợ kiểm tra, quan sát và đánh giá kỹ thuật phía trình duyệt.</li>
  <li><strong>Nâng cao UI/UX &amp; sự tiện lợi:</strong> Cải thiện trải nghiệm đọc, tương tác, bố cục và thao tác nhanh gọn hơn.</li>
  <li><strong>Cá nhân hóa (Personalization):</strong> Tùy biến bảng màu, chế độ sáng/tối, hình nền, phông chữ, kích thước bảng và tiện ích theo sở thích cá nhân.</li>
</ul>

<h4>Miễn trừ trách nhiệm</h4>
<div class="rc-license-warn" role="note">
  <strong>Nhà phát triển (dev) hoàn toàn không chịu trách nhiệm</strong> đối với mọi hành động người dùng đã làm, đang làm hoặc sẽ làm khi sử dụng tiện ích này. Nếu có bất kỳ sự cố hay hậu quả nào xảy ra (như người dùng tự ý gian lận, vi phạm quy chế và bị xử phạt, cảnh cáo, đình chỉ, khóa tài khoản hoặc các hình thức kỷ luật khác), <strong>người dùng tự chịu hoàn toàn trách nhiệm</strong>.
</div>

<h4>Giấy phép GPL-3.0 &amp; Điều khoản</h4>
<p class="rc-license-text"><strong>Ultimate RC tools</strong> được phát hành theo giấy phép <strong>GNU General Public License v3.0 (GPL-3.0)</strong>: bạn có quyền sử dụng, tìm hiểu, chia sẻ và chỉnh sửa mã nguồn. Mọi bản chỉnh sửa hoặc phân phối lại phải tiếp tục giữ giấy phép GPL-3.0 và công khai mã nguồn. Xem toàn văn tại <a class="rc-license-link" href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noopener noreferrer">GNU GPL v3.0</a>.</p>
<p class="rc-license-text">Tiện ích được cung cấp nguyên trạng (<em>&ldquo;as-is&rdquo;</em>), không kèm theo bất kỳ bảo đảm nào. Việc tiếp tục cài đặt hoặc sử dụng đồng nghĩa với việc bạn đã đọc, hiểu rõ và đồng ý tự chịu trách nhiệm hoàn toàn cho cách sử dụng của mình.</p>
<p class="rc-license-meta">Ultimate RC tools · v${HUB_VER} · GPL-3.0</p>
`);
}
