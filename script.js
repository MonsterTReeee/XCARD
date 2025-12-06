// 等待DOM加载完成
let xUrlInput, generateBtn, errorMessage, cardContainer, cardUsername, cardUrl, qrcode, copyUrlBtn, downloadBtn, resetBtn;

function initElements() {
    xUrlInput = document.getElementById('xUrlInput');
    generateBtn = document.getElementById('generateBtn');
    errorMessage = document.getElementById('errorMessage');
    cardContainer = document.getElementById('cardContainer');
    cardUsername = document.getElementById('cardUsername');
    cardUrl = document.getElementById('cardUrl');
    qrcode = document.getElementById('qrcode');
    copyUrlBtn = document.getElementById('copyUrlBtn');
    downloadBtn = document.getElementById('downloadBtn');
    resetBtn = document.getElementById('resetBtn');
}

// 验证X URL格式
function validateXUrl(url) {
    if (!url) {
        return { valid: false, message: '请输入URL' };
    }

    // 清理URL（去除前后空格）
    url = url.trim();

    // 支持多种X/Twitter URL格式
    const patterns = [
        /^https?:\/\/(www\.)?(x\.com|twitter\.com)\/.+/i,
        /^(x\.com|twitter\.com)\/.+/i
    ];

    let isValid = false;
    for (const pattern of patterns) {
        if (pattern.test(url)) {
            isValid = true;
            break;
        }
    }

    if (!isValid) {
        return { 
            valid: false, 
            message: '请输入有效的X主页URL，例如：https://x.com/username 或 https://twitter.com/username' 
        };
    }

    // 规范化URL
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
    }

    // 确保使用x.com域名
    url = url.replace(/twitter\.com/g, 'x.com');

    return { valid: true, url: url };
}

// 从URL提取用户名
function extractUsername(url) {
    const match = url.match(/(?:x\.com|twitter\.com)\/([^\/\?]+)/i);
    return match ? match[1] : 'X用户';
}

// 显示错误信息
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
    setTimeout(() => {
        errorMessage.classList.remove('show');
    }, 5000);
}

// 隐藏错误信息
function hideError() {
    errorMessage.classList.remove('show');
}

// 获取X用户头像URL
function getXAvatarUrl(username) {
    // 尝试多个头像源，按优先级排序
    // 方案1: 使用unavatar.io（支持CORS）
    // 方案2: 直接使用Twitter头像URL（可能CORS限制）
    // 方案3: 使用默认头像
    const avatarUrls = [
        `https://unavatar.io/twitter/${username}`,
        `https://unavatar.io/twitter/${username}?fallback=https://abs.twimg.com/sticky/default_profile_images/default_profile_normal.png`
    ];
    return avatarUrls[0];
}

// 在二维码中心添加头像
function addLogoToQRCode(canvas, username, url) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const logoSize = size * 0.25; // 头像大小为二维码的25%
    const logoX = (size - logoSize) / 2;
    const logoY = (size - logoSize) / 2;
    const centerX = size / 2;
    const centerY = size / 2;
    
    // 绘制白色背景圆（稍大一点，作为边框效果）
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(centerX, centerY, logoSize / 2 + 6, 0, 2 * Math.PI);
    ctx.fill();
    
    // 绘制浅灰色边框
    ctx.strokeStyle = '#e1e8ed';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 创建头像图片
    const img = new Image();
    img.crossOrigin = 'anonymous'; // 处理CORS
    
    let logoDrawn = false;
    
    img.onload = function() {
        if (logoDrawn) return;
        logoDrawn = true;
        
        // 绘制圆形头像
        ctx.save();
        ctx.beginPath();
        ctx.arc(centerX, centerY, logoSize / 2, 0, 2 * Math.PI);
        ctx.clip();
        ctx.drawImage(img, logoX, logoY, logoSize, logoSize);
        ctx.restore();
    };
    
    img.onerror = function() {
        if (logoDrawn) return;
        logoDrawn = true;
        // 如果头像加载失败，绘制X logo
        drawXLogo(ctx, centerX, centerY, logoSize / 2);
    };
    
    // 尝试加载头像，如果失败则使用X logo
    img.src = getXAvatarUrl(username);
    
    // 设置超时，如果2秒内未加载完成，使用X logo
    setTimeout(() => {
        if (!logoDrawn) {
            logoDrawn = true;
            drawXLogo(ctx, centerX, centerY, logoSize / 2);
        }
    }, 2000);
}

// 绘制X logo（备用方案）
function drawXLogo(ctx, x, y, radius) {
    ctx.fillStyle = '#1da1f2';
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
    
    // 绘制X字母
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${radius * 1.2}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('𝕏', x, y);
}

// 生成二维码
function generateQRCode(url, username) {
    if (!qrcode) {
        console.error('qrcode元素未找到');
        return;
    }
    
    qrcode.innerHTML = ''; // 清空之前的内容
    
    try {
        // 检查QRCode库是否加载（qrcode库可能导出为QRCode或qrcode）
        const QRCodeLib = window.QRCode || window.qrcode;
        console.log('检查QRCode库:', typeof QRCodeLib, typeof window.QRCode, typeof window.qrcode);
        
        if (!QRCodeLib) {
            console.error('QRCode库未加载，使用在线API备用方案');
            // 使用在线API作为备用方案（不支持logo）
            const img = document.createElement('img');
            img.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
            img.alt = '二维码';
            img.style.maxWidth = '200px';
            img.style.height = 'auto';
            img.onerror = function() {
                showError('二维码生成失败，请检查网络连接');
            };
            qrcode.appendChild(img);
            return;
        }

        // 使用QRCode.js的toCanvas方法
        const canvas = document.createElement('canvas');
        
        // 尝试使用toCanvas方法
        if (QRCodeLib.toCanvas) {
            QRCodeLib.toCanvas(canvas, url, {
                width: 200,
                margin: 2,
                color: {
                    dark: '#14171a',
                    light: '#ffffff'
                },
                errorCorrectionLevel: 'H' // 使用高错误纠正级别，以便在中心添加logo
            }, function (error) {
                if (error) {
                    console.error('二维码生成失败:', error);
                    // 使用备用方案
                    useOnlineQRAPI(url);
                } else {
                    // 在二维码中心添加头像
                    if (username) {
                        addLogoToQRCode(canvas, username, url);
                    }
                    qrcode.appendChild(canvas);
                }
            });
        } else if (QRCodeLib.toDataURL) {
            // 使用toDataURL方法
            QRCodeLib.toDataURL(url, {
                width: 200,
                margin: 2,
                color: {
                    dark: '#14171a',
                    light: '#ffffff'
                },
                errorCorrectionLevel: 'H'
            }, function (error, dataUrl) {
                if (error) {
                    console.error('二维码生成失败:', error);
                    useOnlineQRAPI(url);
                } else {
                    // 创建canvas来添加logo
                    const img = new Image();
                    img.onload = function() {
                        const canvas = document.createElement('canvas');
                        canvas.width = 200;
                        canvas.height = 200;
                        const ctx = canvas.getContext('2d');
                        ctx.drawImage(img, 0, 0);
                        
                        // 添加头像
                        if (username) {
                            addLogoToQRCode(canvas, username, url);
                        }
                        
                        qrcode.appendChild(canvas);
                    };
                    img.src = dataUrl;
                }
            });
        } else {
            // 使用构造函数方式（某些版本的qrcode库）
            try {
                const qr = new QRCodeLib(qrcode, {
                    text: url,
                    width: 200,
                    height: 200,
                    colorDark: '#14171a',
                    colorLight: '#ffffff',
                    correctLevel: QRCodeLib.CorrectLevel ? QRCodeLib.CorrectLevel.H : 2
                });
                
                // 等待二维码生成后添加logo
                setTimeout(() => {
                    const canvas = qrcode.querySelector('canvas');
                    if (canvas && username) {
                        addLogoToQRCode(canvas, username, url);
                    }
                }, 100);
            } catch (e) {
                console.error('构造函数方式失败:', e);
                useOnlineQRAPI(url);
            }
        }
    } catch (error) {
        console.error('二维码生成错误:', error);
        useOnlineQRAPI(url);
    }
}

// 使用在线API生成二维码的备用方案
function useOnlineQRAPI(url) {
    const img = document.createElement('img');
    img.src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(url)}`;
    img.alt = '二维码';
    img.style.maxWidth = '200px';
    img.style.height = 'auto';
    img.onerror = function() {
        showError('二维码生成失败，请检查网络连接');
    };
    qrcode.innerHTML = '';
    qrcode.appendChild(img);
}

// 生成名片
function generateCard() {
    console.log('生成名片按钮被点击');
    hideError();
    
    if (!xUrlInput) {
        console.error('xUrlInput元素未找到');
        showError('页面元素加载失败，请刷新页面');
        return;
    }
    
    const inputValue = xUrlInput.value;
    console.log('输入的URL:', inputValue);
    
    const validation = validateXUrl(inputValue);

    if (!validation.valid) {
        showError(validation.message);
        return;
    }

    const url = validation.url;
    const username = extractUsername(url);
    console.log('验证后的URL:', url);
    console.log('提取的用户名:', username);

    // 更新名片内容
    if (cardUsername) cardUsername.textContent = `@${username}`;
    if (cardUrl) cardUrl.textContent = url;

    // 生成二维码（传递用户名以便添加头像）
    generateQRCode(url, username);

    // 显示名片
    if (cardContainer) {
        cardContainer.classList.remove('hidden');
        // 滚动到名片位置
        cardContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// 复制URL到剪贴板
function copyUrl() {
    const url = cardUrl.textContent;
    
    navigator.clipboard.writeText(url).then(() => {
        const originalText = copyUrlBtn.textContent;
        copyUrlBtn.textContent = '✓ 已复制';
        copyUrlBtn.style.background = '#1da1f2';
        
        setTimeout(() => {
            copyUrlBtn.textContent = originalText;
            copyUrlBtn.style.background = '#1da1f2';
        }, 2000);
    }).catch(err => {
        console.error('复制失败:', err);
        showError('复制失败，请手动复制');
    });
}

// 下载名片（作为图片）
function downloadCard() {
    const card = document.querySelector('.card');
    
    // 使用html2canvas库来将卡片转换为图片
    // 如果没有html2canvas，我们提供一个替代方案
    if (typeof html2canvas === 'undefined') {
        // 创建一个新窗口显示名片，用户可以右键保存
        const printWindow = window.open('', '_blank');
        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>X名片 - ${cardUsername.textContent}</title>
                <style>
                    body {
                        margin: 0;
                        padding: 40px;
                        background: white;
                        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                    }
                    ${document.querySelector('style')?.textContent || ''}
                </style>
            </head>
            <body>
                ${card.outerHTML}
            </body>
            </html>
        `);
        printWindow.document.close();
        printWindow.print();
    } else {
        html2canvas(card, {
            backgroundColor: '#ffffff',
            scale: 2
        }).then(canvas => {
            const link = document.createElement('a');
            link.download = `X名片-${cardUsername.textContent}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        });
    }
}

// 重置表单
function resetForm() {
    xUrlInput.value = '';
    cardContainer.classList.add('hidden');
    qrcode.innerHTML = '';
    hideError();
    xUrlInput.focus();
}

// 初始化事件监听
function initEventListeners() {
    if (generateBtn) {
        generateBtn.addEventListener('click', generateCard);
    }

    if (xUrlInput) {
        xUrlInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                generateCard();
            }
        });
    }

    if (copyUrlBtn) {
        copyUrlBtn.addEventListener('click', copyUrl);
    }
    
    if (downloadBtn) {
        downloadBtn.addEventListener('click', downloadCard);
    }
    
    if (resetBtn) {
        resetBtn.addEventListener('click', resetForm);
    }
}

// 页面加载完成后初始化
window.addEventListener('DOMContentLoaded', () => {
    initElements();
    initEventListeners();
    if (xUrlInput) {
        xUrlInput.focus();
    }
});

// 如果DOM已经加载完成，立即初始化
if (document.readyState === 'loading') {
    // DOM还在加载中，等待DOMContentLoaded事件
} else {
    // DOM已经加载完成，立即初始化
    initElements();
    initEventListeners();
    if (xUrlInput) {
        xUrlInput.focus();
    }
}

