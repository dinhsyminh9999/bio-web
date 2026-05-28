const SUPABASE_URL = "https://ysvezhmcwnfkfsxuexgx.supabase.co";
const SUPABASE_KEY = "sb_publishable_e7g65j_02BX0SB29Rl5r2w_2x0ev3mQ";

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;
let currentProfile = null;

let socialLinks = [];
let banks = [];
let bankApiList = [];
let selectedBank = null;

const icons = {
  facebook:{
    name:"Facebook",
    icon:"https://cdn-icons-png.flaticon.com/512/5968/5968764.png"
  },
  tiktok:{
    name:"TikTok",
    icon:"https://cdn-icons-png.flaticon.com/512/3046/3046121.png"
  },
  instagram:{
    name:"Instagram",
    icon:"https://cdn-icons-png.flaticon.com/512/2111/2111463.png"
  },
  telegram:{
    name:"Telegram",
    icon:"https://cdn-icons-png.flaticon.com/512/2111/2111646.png"
  },
  zalo:{
    name:"Zalo",
    icon:"https://upload.wikimedia.org/wikipedia/commons/9/91/Icon_of_Zalo.svg"
  }
};

const pages = ["homePage","authPage","adminPage","publicPage"];

function showPage(id){
  pages.forEach(page => document.getElementById(page).classList.add("hidden"));
  document.getElementById(id).classList.remove("hidden");
}

function updateTopbar(){
  document.getElementById("loginBtn").classList.toggle("hidden", !!currentUser);
  document.getElementById("adminBtn").classList.toggle("hidden", !currentUser);
  document.getElementById("logoutBtn").classList.toggle("hidden", !currentUser);
}

function showHome(){
  location.hash = "";
  showPage("homePage");
}

function showAuth(){
  location.hash = "";
  showPage("authPage");
}

async function showAdmin(){
  if(!currentUser){
    showAuth();
    return;
  }

  location.hash = "";
  await loadMyProfile();
  showPage("adminPage");
}

function switchAuth(type){
  document.getElementById("loginForm").classList.toggle("hidden", type !== "login");
  document.getElementById("registerForm").classList.toggle("hidden", type !== "register");

  document.getElementById("tabLogin").classList.toggle("active", type === "login");
  document.getElementById("tabRegister").classList.toggle("active", type === "register");
}

async function register(){
  const name = document.getElementById("regName").value.trim();
  const username = document.getElementById("regUsername").value.trim().toLowerCase();
  const email = document.getElementById("regEmail").value.trim();
  const password = document.getElementById("regPassword").value;

  if(!name || !username || !email || !password){
    alert("Vui lòng nhập đủ thông tin");
    return;
  }

  if(!/^[a-z0-9_-]{3,20}$/.test(username)){
    alert("Username chỉ dùng chữ thường, số, dấu _ hoặc -");
    return;
  }

  const { data: exists } = await db
    .from("profiles")
    .select("username")
    .eq("username", username)
    .maybeSingle();

  if(exists){
    alert("Username đã có người dùng");
    return;
  }

  const { data, error } = await db.auth.signUp({
    email,
    password
  });

  if(error){
    alert(error.message);
    return;
  }

  const user = data.user;

  if(!user){
    alert("Đã gửi email xác nhận. Hãy xác nhận email rồi đăng nhập lại.");
    return;
  }

  const { error: profileError } = await db.from("profiles").insert({
    id:user.id,
    username,
    name,
    bio:"",
    avatar_url:"",
    cover_url:"",
    verified:true,
    bg_color:"#0f172a",
    card_color:"#111827",
    button_color:"#2563eb",
    social_links:[],
    banks:[]
  });

  if(profileError){
    alert(profileError.message);
    return;
  }

  alert("Đăng ký thành công");
  currentUser = user;
  updateTopbar();
  await showAdmin();
}

async function login(){
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;

  if(!email || !password){
    alert("Vui lòng nhập email và mật khẩu");
    return;
  }

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if(error){
    alert(error.message);
    return;
  }

  currentUser = data.user;
  updateTopbar();
  await showAdmin();
}

async function logout(){
  await db.auth.signOut();
  currentUser = null;
  currentProfile = null;
  updateTopbar();
  showHome();
}

const nameInput = document.getElementById("name");
const bioInput = document.getElementById("bio");
const verifiedToggle = document.getElementById("verifiedToggle");

nameInput.addEventListener("input", updateProfilePreview);
bioInput.addEventListener("input", updateProfilePreview);

verifiedToggle.addEventListener("change", function(){
  document.getElementById("verifiedBadge").style.display =
    this.checked ? "flex" : "none";
});

async function loadMyProfile(){
  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", currentUser.id)
    .single();

  if(error){
    alert(error.message);
    return;
  }

  currentProfile = data;

  document.getElementById("name").value = data.name || "";
  document.getElementById("bio").value = data.bio || "";
  document.getElementById("verifiedToggle").checked = data.verified !== false;

  document.getElementById("bgColor").value = data.bg_color || "#0f172a";
  document.getElementById("cardColor").value = data.card_color || "#111827";
  document.getElementById("buttonColor").value = data.button_color || "#2563eb";

  socialLinks = Array.isArray(data.social_links) ? data.social_links : [];
  banks = Array.isArray(data.banks) ? data.banks : [];

  document.getElementById("myBioUrl").innerText =
    location.origin + location.pathname + "#/" + data.username;

  applyColors();
  updateProfilePreview();

  if(data.avatar_url){
    document.getElementById("previewAvatar").src = data.avatar_url;
  }

  if(data.cover_url){
    document.getElementById("previewCover").style.backgroundImage = `url(${data.cover_url})`;
  }else{
    document.getElementById("previewCover").style.backgroundImage = "";
  }

  renderSocialLinks();
  renderBanks();
}

function updateProfilePreview(){
  document.getElementById("previewName").innerText =
    nameInput.value || "Tên của bạn";

  document.getElementById("previewBio").innerText =
    bioInput.value || "Tiểu sử của bạn";

  document.getElementById("verifiedBadge").style.display =
    verifiedToggle.checked ? "flex" : "none";
}

document.getElementById("avatarInput").addEventListener("change", async function(e){
  const file = e.target.files[0];
  if(!file) return;

  const url = await uploadImage(file, "avatar");
  if(url){
    currentProfile.avatar_url = url;
    document.getElementById("previewAvatar").src = url;
  }
});

document.getElementById("coverInput").addEventListener("change", async function(e){
  const file = e.target.files[0];
  if(!file) return;

  const url = await uploadImage(file, "cover");
  if(url){
    currentProfile.cover_url = url;
    document.getElementById("previewCover").style.backgroundImage = `url(${url})`;
  }
});

async function uploadImage(file, type){
  if(!currentUser){
    alert("Bạn cần đăng nhập");
    return null;
  }

  const ext = file.name.split(".").pop();
  const path = `${currentUser.id}/${type}-${Date.now()}.${ext}`;

  const { error } = await db.storage
    .from("bio-images")
    .upload(path, file, {
      cacheControl:"3600",
      upsert:true
    });

  if(error){
    alert("Upload ảnh lỗi. Hãy tạo bucket bio-images trong Supabase Storage.");
    return null;
  }

  const { data } = db.storage
    .from("bio-images")
    .getPublicUrl(path);

  return data.publicUrl;
}

function toggleLinkForm(){
  document.getElementById("linkForm").classList.toggle("active");
}

function addSocialLink(){

  const platform =
  document.getElementById("platform").value;

  let value =
  document.getElementById("socialUrl")
  .value
  .trim();

  if(!value){
    alert("Vui lòng nhập username, ID hoặc số điện thoại");
    return;
  }

  value = value.replace("@","").trim();

  let finalUrl = "";

  if(platform === "facebook"){

    finalUrl =
    value.startsWith("http")
      ? value
      : `https://facebook.com/${value}`;

  }

  if(platform === "instagram"){

    finalUrl =
    value.startsWith("http")
      ? value
      : `https://instagram.com/${value}`;

  }

  if(platform === "tiktok"){

    finalUrl =
    value.startsWith("http")
      ? value
      : `https://www.tiktok.com/@${value}`;

  }

  if(platform === "telegram"){

    finalUrl =
    value.startsWith("http")
      ? value
      : `https://t.me/${value}`;

  }

  if(platform === "zalo"){

    finalUrl =
    value.startsWith("http")
      ? value
      : `https://zalo.me/${value}`;

  }

  socialLinks.push({
    platform,
    url:finalUrl,
    display:value
  });

  document.getElementById("socialUrl").value = "";

  renderSocialLinks();

}

function removeSocialLink(index){
  socialLinks.splice(index,1);
  renderSocialLinks();
}

function renderSocialLinks(){
  const editor = document.getElementById("socialList");
  const preview = document.getElementById("socialPreview");

  editor.innerHTML = socialLinks.map((item,index)=>{
    const info = icons[item.platform];

    return `
      <div class="social-item-editor">
        <span>${info.name}: ${item.url}</span>
        <button onclick="removeSocialLink(${index})">Xóa</button>
      </div>
    `;
  }).join("");

  preview.innerHTML = socialLinks.map((item)=>{
    const info = icons[item.platform];

    return `
      <a class="social-card" href="${item.url}" target="_blank">
        <img src="${info.icon}">
        <span>${info.name}</span>
      </a>
    `;
  }).join("");
}

function loadBanksFromApi(){
  const dropdown = document.getElementById("bankDropdown");

  dropdown.innerHTML = `
    <div class="bank-option">
      <span>Đang tải danh sách ngân hàng...</span>
    </div>
  `;

  fetch("https://api.vietqr.io/v2/banks")
    .then(res => res.json())
    .then(data => {
      bankApiList = data.data || [];
      renderBankDropdown(bankApiList);
    })
    .catch(() => {
      dropdown.innerHTML = `
        <div class="bank-option">
          <span>Không tải được danh sách ngân hàng. Hãy chạy bằng Live Server.</span>
        </div>
      `;
    });
}

loadBanksFromApi();

function toggleBankForm(){
  document.getElementById("bankForm").classList.toggle("active");

  if(bankApiList.length > 0 && !selectedBank){
    renderBankDropdown(bankApiList);
  }
}

function renderBankDropdown(list){
  const dropdown = document.getElementById("bankDropdown");

  if(!list.length){
    dropdown.innerHTML = `
      <div class="bank-option">
        <span>Không tìm thấy ngân hàng</span>
      </div>
    `;
    return;
  }

  dropdown.innerHTML = list.map((bank)=>{
    return `
      <div class="bank-option" onclick="selectBankByBin('${bank.bin}')">
        <img src="${bank.logo}">
        <span>${bank.shortName} - ${bank.name}</span>
      </div>
    `;
  }).join("");
}

function filterBanks(){
  const keyword = document.getElementById("bankSearch").value.toLowerCase().trim();

  if(!keyword){
    selectedBank = null;
    renderBankDropdown(bankApiList);
    return;
  }

  const filtered = bankApiList.filter(bank =>
    bank.shortName.toLowerCase().includes(keyword) ||
    bank.name.toLowerCase().includes(keyword) ||
    bank.bin.includes(keyword)
  );

  selectedBank = null;
  renderBankDropdown(filtered);
}

function selectBankByBin(bin){
  selectedBank = bankApiList.find(bank => bank.bin == bin);

  if(!selectedBank){
    alert("Ngân hàng không hợp lệ");
    return;
  }

  document.getElementById("bankSearch").value =
    selectedBank.shortName + " - " + selectedBank.name;

  document.getElementById("bankDropdown").innerHTML = `
    <div class="bank-option bank-selected">
      <img src="${selectedBank.logo}">
      <span>Đã chọn: ${selectedBank.shortName}</span>
    </div>
  `;
}

function addBank(){
  const bankAccount = document.getElementById("bankAccount").value.trim();
  const bankOwner = document.getElementById("bankOwner").value.trim();

  if(bankApiList.length === 0){
    alert("Danh sách ngân hàng chưa tải xong. Đợi vài giây rồi thử lại.");
    return;
  }

  if(!selectedBank){
    alert("Vui lòng chọn ngân hàng trong danh sách");
    return;
  }

  if(!bankAccount || !bankOwner){
    alert("Vui lòng nhập số tài khoản và tên chủ tài khoản");
    return;
  }

  banks.push({
    bankName:selectedBank.shortName,
    bankFullName:selectedBank.name,
    bankBin:selectedBank.bin,
    bankLogo:selectedBank.logo,
    bankAccount,
    bankOwner
  });

  document.getElementById("bankSearch").value = "";
  document.getElementById("bankAccount").value = "";
  document.getElementById("bankOwner").value = "";
  document.getElementById("bankDropdown").innerHTML = "";

  selectedBank = null;

  renderBanks();
  renderBankDropdown(bankApiList);
}

function removeBank(index){
  banks.splice(index,1);
  renderBanks();
}

function renderBanks(){
  const bankPreview = document.getElementById("bankPreview");
  const bankList = document.getElementById("bankList");

  bankList.innerHTML = banks.map((bank,index)=>{
    return `
      <div class="social-item-editor">
        <span>${bank.bankName}: ${bank.bankAccount}</span>
        <button onclick="removeBank(${index})">Xóa</button>
      </div>
    `;
  }).join("");

  bankPreview.innerHTML = banks.map((bank,index)=>{
    return `
      <div class="bank">
        <div class="bank-title">
          <img src="${bank.bankLogo}">
          <div>
            <h3>${bank.bankName}</h3>
            <p>${bank.bankFullName}</p>
          </div>
        </div>

        <p>Chủ tài khoản: ${bank.bankOwner}</p>
        <p>STK: ${bank.bankAccount}</p>

        <input
          type="number"
          id="amount-${index}"
          placeholder="Nhập số tiền muốn thanh toán"
        >

        <div class="row">
          <button class="copy-btn" onclick="copyBank('${bank.bankAccount}')">
            Sao chép STK
          </button>

          <button class="qr-btn" onclick="openQR('${bank.bankBin}','${bank.bankAccount}','${bank.bankOwner}','amount-${index}')">
            Tạo QR
          </button>
        </div>
      </div>
    `;
  }).join("");
}

function copyBank(text){
  navigator.clipboard.writeText(text);
  alert("Đã sao chép STK");
}

function openQR(bin, account, owner, amountId){
  const amount = document.getElementById(amountId).value;

  let url =
    `https://img.vietqr.io/image/${bin}-${account}-compact2.png?accountName=${encodeURIComponent(owner)}&addInfo=${encodeURIComponent("Thanh toan bio")}`;

  if(amount){
    url += `&amount=${amount}`;
  }

  window.open(url,"_blank");
}

const bgColor = document.getElementById("bgColor");
const cardColor = document.getElementById("cardColor");
const buttonColor = document.getElementById("buttonColor");

bgColor.addEventListener("input", function(){
  document.documentElement.style.setProperty("--bg-color", this.value);
});

cardColor.addEventListener("input", function(){
  document.documentElement.style.setProperty("--card-color", this.value);
});

buttonColor.addEventListener("input", function(){
  document.documentElement.style.setProperty("--button-color", this.value);
});

function applyColors(){
  document.documentElement.style.setProperty("--bg-color", document.getElementById("bgColor").value);
  document.documentElement.style.setProperty("--card-color", document.getElementById("cardColor").value);
  document.documentElement.style.setProperty("--button-color", document.getElementById("buttonColor").value);
}

async function saveProfile(){
  if(!currentUser || !currentProfile){
    alert("Bạn cần đăng nhập");
    return;
  }

  const updateData = {
    name:document.getElementById("name").value.trim(),
    bio:document.getElementById("bio").value.trim(),
    verified:document.getElementById("verifiedToggle").checked,
    bg_color:document.getElementById("bgColor").value,
    card_color:document.getElementById("cardColor").value,
    button_color:document.getElementById("buttonColor").value,
    social_links:socialLinks,
    banks:banks,
    avatar_url:currentProfile.avatar_url || "",
    cover_url:currentProfile.cover_url || ""
  };

  const { error } = await db
    .from("profiles")
    .update(updateData)
    .eq("id", currentUser.id);

  if(error){
    alert(error.message);
    return;
  }

  alert("Đã lưu Bio");
}

async function showPublicBio(username){
  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("username", username)
    .maybeSingle();

  if(error || !data){
    document.getElementById("publicBio").innerHTML = `
      <div class="card">
        <h2>Không tìm thấy Bio</h2>
        <p>Link này chưa tồn tại.</p>
      </div>
    `;
    showPage("publicPage");
    return;
  }

  document.getElementById("publicBio").innerHTML = renderPublicBio(data);
  showPage("publicPage");
}

function renderPublicBio(data){
  const social = Array.isArray(data.social_links) ? data.social_links : [];
  const bankList = Array.isArray(data.banks) ? data.banks : [];

  return `
    <style>
      body{
        background:${data.bg_color || "#0f172a"};
      }
      .public-wrap .preview{
        background:${data.card_color || "#111827"};
      }
    </style>

    <div class="public-wrap">
      <div class="preview">
        <div class="cover" style="${data.cover_url ? `background-image:url('${data.cover_url}')` : ""}">
          <img src="${data.avatar_url || "https://i.pravatar.cc/300"}" class="avatar">
        </div>

        <div class="profile">
          <h2 class="name-box">
            <span>${data.name || "Tên của bạn"}</span>
            ${data.verified ? `<span class="verified-badge">✓</span>` : ""}
          </h2>
          <p>${data.bio || ""}</p>
        </div>

        <div class="social-preview">
          ${social.map(item => {
            const info = icons[item.platform] || icons.facebook;
            return `
              <a class="social-card" href="${item.url}" target="_blank">
                <img src="${info.icon}">
                <span>${info.name}</span>
              </a>
            `;
          }).join("")}
        </div>

        <div class="bank-preview">
          ${bankList.map((bank,index)=>{
            return `
              <div class="bank">
                <div class="bank-title">
                  <img src="${bank.bankLogo}">
                  <div>
                    <h3>${bank.bankName}</h3>
                    <p>${bank.bankFullName}</p>
                  </div>
                </div>

                <p>Chủ tài khoản: ${bank.bankOwner}</p>
                <p>STK: ${bank.bankAccount}</p>

                <input
                  type="number"
                  id="public-amount-${index}"
                  placeholder="Nhập số tiền muốn thanh toán"
                >

                <div class="row">
                  <button class="copy-btn" onclick="copyBank('${bank.bankAccount}')">
                    Sao chép STK
                  </button>

                  <button class="qr-btn" onclick="openQR('${bank.bankBin}','${bank.bankAccount}','${bank.bankOwner}','public-amount-${index}')">
                    Tạo QR
                  </button>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    </div>
  `;
}

async function init(){
  const { data } = await db.auth.getSession();
  currentUser = data.session?.user || null;
  updateTopbar();

  const hash = location.hash.replace("#/","").trim();

  if(hash){
    await showPublicBio(hash);
    return;
  }

  if(currentUser){
    await showAdmin();
  }else{
    showHome();
  }
}

window.addEventListener("hashchange", async ()=>{
  const hash = location.hash.replace("#/","").trim();

  if(hash){
    await showPublicBio(hash);
  }
});

init();
