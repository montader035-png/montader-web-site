/* BlueStep - Static Storefront (Arabic RTL) */

const fmtIqd = new Intl.NumberFormat("ar-IQ", {
	style: "currency",
	currency: "IQD",
	maximumFractionDigits: 0,
});

const els = {
	grid: document.getElementById("productGrid"),
	search: document.getElementById("searchInput"),
	category: document.getElementById("categorySelect"),
	size: document.getElementById("sizeSelect"),
	cartCount: document.getElementById("cartCount"),
	cartTotal: document.getElementById("cartTotal"),
	cartItems: document.getElementById("cartItems"),
	openCartBtn: document.getElementById("openCartBtn"),
	closeCartBtn: document.getElementById("closeCartBtn"),
	drawer: document.getElementById("cartDrawer"),
	overlay: document.getElementById("drawerOverlay"),
	goCheckoutBtn: document.getElementById("goCheckoutBtn"),
	scrollToCheckout: document.getElementById("scrollToCheckout"),
	year: document.getElementById("year"),

	orderForm: document.getElementById("orderForm"),
	orderMessage: document.getElementById("orderMessage"),
	copyOrderBtn: document.getElementById("copyOrderBtn"),
	clearCartBtn: document.getElementById("clearCartBtn"),

	customerName: document.getElementById("customerName"),
	phone: document.getElementById("phone"),
	address: document.getElementById("address"),
	delivery: document.getElementById("delivery"),
	payment: document.getElementById("payment"),
	notes: document.getElementById("notes"),
};

let catalog = { currency: "IQD", products: [] };

const CART_KEY = "bluestep_cart_v1";

function loadCart() {
	try {
		return JSON.parse(localStorage.getItem(CART_KEY) || "[]");
	} catch {
		return [];
	}
}

function saveCart(cart) {
	localStorage.setItem(CART_KEY, JSON.stringify(cart));
}

function cartCount(cart) {
	return cart.reduce((sum, it) => sum + it.qty, 0);
}

function cartTotal(cart) {
	return cart.reduce((sum, it) => sum + it.qty * it.price, 0);
}

function upsertCartItem(cart, product, size, deltaQty) {
	const key = `${product.id}__${String(size)}`;
	const idx = cart.findIndex((x) => x.key === key);
	if (idx === -1) {
		if (deltaQty <= 0) return cart;
		cart.push({
			key,
			id: product.id,
			name: product.name,
			category: product.category,
			size,
			price: product.price,
			qty: deltaQty,
		});
		return cart;
	}
	cart[idx].qty += deltaQty;
	if (cart[idx].qty <= 0) cart.splice(idx, 1);
	return cart;
}

function unique(arr) {
	return Array.from(new Set(arr));
}

function normalize(str) {
	return (str || "")
		.toString()
		.trim()
		.replace(/\s+/g, " ")
		.toLowerCase();
}

function buildFilters() {
	const categories = unique(["الكل", ...catalog.products.map((p) => p.category)]);
	els.category.innerHTML = categories
		.map((c) => `<option value="${c}">${c}</option>`)
		.join("");

	const allSizes = catalog.products.flatMap((p) => p.sizes || []);
	const sizes = unique(["الكل", ...allSizes.map((s) => String(s))]);
	els.size.innerHTML = sizes.map((s) => `<option value="${s}">${s}</option>`).join("");
}

function productMatches(product, q, category, size) {
	const qn = normalize(q);
	const nameMatch = !qn || normalize(product.name).includes(qn) || normalize(product.id).includes(qn);
	const categoryMatch = category === "الكل" || product.category === category;
	const sizeMatch = size === "الكل" || (product.sizes || []).map((s) => String(s)).includes(String(size));
	return nameMatch && categoryMatch && sizeMatch;
}

function renderProducts() {
	const q = els.search.value;
	const category = els.category.value || "الكل";
	const size = els.size.value || "الكل";

	const filtered = catalog.products.filter((p) => productMatches(p, q, category, size));

	if (!filtered.length) {
		els.grid.innerHTML = `<div class="muted">لا توجد نتائج مطابقة.</div>`;
		return;
	}

	els.grid.innerHTML = filtered
		.map((p) => {
			const price = fmtIqd.format(p.price);
			const badge = p.badge ? `<span class="tag">${p.badge}</span>` : "";
			const img = p.image
				? `<img class="card__imgEl" src="${p.image}" alt="${p.name}" loading="lazy" />`
				: `<div class="card__imgFallback" aria-hidden="true">${p.category === "أحذية" ? "SHOES" : p.category === "ملابس" ? "WEAR" : "GEAR"}</div>`;

			return `
				<article class="card">
					<div class="card__img">${img}</div>
					<div class="card__body">
						<div class="card__title">${p.name}</div>
						<div class="card__meta">
							<span>${p.id}</span>
							${badge}
						</div>
						<div class="card__meta">
							<strong class="card__price">${price}</strong>
							<span class="muted">${p.category}</span>
						</div>

						<div class="card__actions">
							<select class="select" data-size-select="${p.id}" aria-label="اختيار المقاس">
								${(p.sizes || []).map((s) => `<option value="${String(s)}">${String(s)}</option>`).join("")}
							</select>
							<button class="btn btn--primary" data-add="${p.id}" type="button">إضافة للسلة</button>
						</div>
					</div>
				</article>
			`;
		})
		.join("");

	// wire add buttons
	filtered.forEach((p) => {
		const btn = els.grid.querySelector(`[data-add="${p.id}"]`);
		btn?.addEventListener("click", () => {
			const select = els.grid.querySelector(`[data-size-select="${p.id}"]`);
			const size = select?.value || (p.sizes?.[0] ?? "-");
			const cart = loadCart();
			upsertCartItem(cart, p, size, 1);
			saveCart(cart);
			refreshCartUI();
			openDrawer();
		});
	});
}

function renderCartItems(cart) {
	if (!cart.length) {
		els.cartItems.innerHTML = `<div class="muted">السلة فارغة.</div>`;
		return;
	}

	els.cartItems.innerHTML = cart
		.map((it) => {
			return `
				<div class="cartItem">
					<div class="cartItem__top">
						<div>
							<div class="cartItem__title">${it.name}</div>
							<div class="cartItem__meta">${it.id} • ${it.category} • مقاس: ${String(it.size)}</div>
						</div>
						<div class="muted">${fmtIqd.format(it.price)}</div>
					</div>
					<div class="cartItem__row">
						<div class="qty" aria-label="تعديل الكمية">
							<button type="button" data-dec="${it.key}">−</button>
							<span>${it.qty}</span>
							<button type="button" data-inc="${it.key}">+</button>
						</div>
						<button class="btn btn--small" type="button" data-remove="${it.key}">حذف</button>
					</div>
				</div>
			`;
		})
		.join("");

	cart.forEach((it) => {
		els.cartItems.querySelector(`[data-inc="${it.key}"]`)?.addEventListener("click", () => {
			const cart2 = loadCart();
			const prod = catalog.products.find((p) => p.id === it.id);
			if (!prod) return;
			upsertCartItem(cart2, prod, it.size, 1);
			saveCart(cart2);
			refreshCartUI();
		});

		els.cartItems.querySelector(`[data-dec="${it.key}"]`)?.addEventListener("click", () => {
			const cart2 = loadCart();
			const prod = catalog.products.find((p) => p.id === it.id);
			if (!prod) return;
			upsertCartItem(cart2, prod, it.size, -1);
			saveCart(cart2);
			refreshCartUI();
		});

		els.cartItems.querySelector(`[data-remove="${it.key}"]`)?.addEventListener("click", () => {
			const cart2 = loadCart().filter((x) => x.key !== it.key);
			saveCart(cart2);
			refreshCartUI();
		});
	});
}

function refreshCartUI() {
	const cart = loadCart();
	els.cartCount.textContent = String(cartCount(cart));
	els.cartTotal.textContent = fmtIqd.format(cartTotal(cart));
	renderCartItems(cart);
	updateOrderMessagePreview();
}

function openDrawer() {
	els.drawer.classList.add("isOpen");
	els.drawer.setAttribute("aria-hidden", "false");
}

function closeDrawer() {
	els.drawer.classList.remove("isOpen");
	els.drawer.setAttribute("aria-hidden", "true");
}

function updateOrderMessagePreview() {
	const cart = loadCart();
	if (!cart.length) {
		els.orderMessage.textContent = "أضف منتجات للسلة ثم املأ النموذج…";
		return;
	}

	const name = els.customerName.value?.trim() || "(بدون اسم)";
	const phone = els.phone.value?.trim() || "(بدون رقم)";
	const address = els.address.value?.trim() || "(بدون عنوان)";
	const delivery = els.delivery.value;
	const payment = els.payment.value;
	const notes = els.notes.value?.trim();

	const lines = [];
	lines.push("طلب جديد — BlueStep");
	lines.push("------------------------");
	lines.push(`الاسم: ${name}`);
	lines.push(`الهاتف: ${phone}`);
	lines.push(`العنوان: ${address}`);
	lines.push(`الاستلام: ${delivery}`);
	lines.push(`الدفع: ${payment}`);
	lines.push("------------------------");
	lines.push("المنتجات:");

	cart.forEach((it, idx) => {
		lines.push(`${idx + 1}) ${it.name} — ${it.id} — مقاس: ${it.size} — كمية: ${it.qty} — ${fmtIqd.format(it.qty * it.price)}`);
	});

	lines.push("------------------------");
	lines.push(`المجموع: ${fmtIqd.format(cartTotal(cart))}`);
	if (notes) {
		lines.push("------------------------");
		lines.push(`ملاحظات: ${notes}`);
	}

	els.orderMessage.textContent = lines.join("\n");
}

async function copyOrderMessage() {
	try {
		await navigator.clipboard.writeText(els.orderMessage.textContent);
		els.copyOrderBtn.textContent = "تم";
		setTimeout(() => (els.copyOrderBtn.textContent = "نسخ"), 900);
	} catch {
		alert("تعذر النسخ. انسخ يدويًا من مربع الرسالة.");
	}
}

async function init() {
	els.year.textContent = String(new Date().getFullYear());

	// ملاحظة: عند فتح index.html مباشرة (file://) بعض المتصفحات تمنع fetch.
	// لذلك نخزن الكاتالوج داخل products.js لتعمل بدون سيرفر.
	catalog = window.BLUESTEP_CATALOG || { currency: "IQD", products: [] };

	buildFilters();
	renderProducts();
	refreshCartUI();

	els.search.addEventListener("input", renderProducts);
	els.category.addEventListener("change", renderProducts);
	els.size.addEventListener("change", renderProducts);

	els.openCartBtn.addEventListener("click", openDrawer);
	els.closeCartBtn.addEventListener("click", closeDrawer);
	els.overlay.addEventListener("click", closeDrawer);

	els.goCheckoutBtn.addEventListener("click", () => {
		closeDrawer();
	});

	els.scrollToCheckout.addEventListener("click", () => {
		document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth" });
	});

	[els.customerName, els.phone, els.address, els.delivery, els.payment, els.notes].forEach((el) => {
		el.addEventListener("input", updateOrderMessagePreview);
		el.addEventListener("change", updateOrderMessagePreview);
	});

	els.orderForm.addEventListener("submit", (e) => {
		e.preventDefault();
		updateOrderMessagePreview();
		// focus output
		els.orderMessage.scrollIntoView({ behavior: "smooth", block: "center" });
	});

	els.copyOrderBtn.addEventListener("click", copyOrderMessage);

	els.clearCartBtn.addEventListener("click", () => {
		saveCart([]);
		refreshCartUI();
		closeDrawer();
	});
}

init();
