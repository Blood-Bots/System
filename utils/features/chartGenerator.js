const { createCanvas } = require("canvas");
const GuildAnalytics = require('../../models/guild/GuildAnalytics');
const { getAnalyticDay } = require("./analyticsHelper");

function drawRoundedBar(ctx, x, y, width, height, radius) {
    if (height <= 0) return;
    if (radius > width / 2) radius = width / 2;
    if (radius > height) radius = height;
    
    ctx.beginPath();
    ctx.moveTo(x, y + height);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height);
    ctx.closePath();
}

async function generateDailyMsgChart(guildId) {
    const today = getAnalyticDay();
    const historyDays = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(today);
        d.setUTCDate(d.getUTCDate() - i);
        historyDays.push(d);
    }
    
    const analyticsRaw = await GuildAnalytics.find({
        guildId,
        date: { $gte: historyDays[0], $lte: historyDays[6] }
    }).sort({ date: 1 });
    
    const analyticsMap = new Map(
        analyticsRaw.map(a => {
            const dateOnly = a.date.toISOString().split('T')[0];
            return [dateOnly, a];
        })
    );
    
    const dataPoints = historyDays.map(date => {
        const dateStr = date.toISOString().split('T')[0];
        const record = analyticsMap.get(dateStr);
        return {
            label: dateStr,
            value: record ? (record.messages || 0) : 0
        };
    });

    const width = 1000;
    const height = 500;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#080914";
    ctx.fillRect(0, 0, width, height);

    const legendX = 430;
    const legendY = 40;
    
    ctx.fillStyle = "#7839f6";
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(legendX, legendY - 14, 50, 18, 4) : ctx.rect(legendX, legendY - 14, 50, 18);
    ctx.fill();
    
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px sans-serif";
    ctx.fillText("Messages", legendX + 60, legendY);

    const chartPaddingLeft = 60;
    const chartPaddingTop = 80;
    const chartWidth = width - chartPaddingLeft * 2;
    const chartHeight = height - chartPaddingTop - 80;
    
    const barWidth = 90;
    const gap = (chartWidth - (barWidth * dataPoints.length)) / (dataPoints.length - 1);
    
    const maxVal = Math.max(...dataPoints.map(dp => dp.value));
    const scaleMax = maxVal === 0 ? 100 : maxVal * 1.15;

    dataPoints.forEach((dp, index) => {
        const x = chartPaddingLeft + index * (barWidth + gap);
        const barHeight = (dp.value / scaleMax) * chartHeight;
        const y = chartPaddingTop + chartHeight - barHeight;

        if (dp.value > 0) {
            const grad = ctx.createLinearGradient(x, y, x, y + barHeight);
            grad.addColorStop(0, "#7839f6");
            grad.addColorStop(1, "#441a9c");
            ctx.fillStyle = grad;
            drawRoundedBar(ctx, x, y, barWidth, barHeight, 15);
            ctx.fill();

            ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
            ctx.lineWidth = 2;
            drawRoundedBar(ctx, x, y, barWidth, barHeight, 15);
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 24px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            const valStr = dp.value.toString();
            if (barHeight > 40) {
                ctx.fillText(valStr, x + barWidth / 2, y + barHeight / 2);
            } else {
                ctx.fillStyle = "#a2a6b8";
                ctx.fillText(valStr, x + barWidth / 2, y - 20);
            }
        } else {
            ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
            ctx.font = "bold 22px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("0", x + barWidth / 2, chartPaddingTop + chartHeight - 15);
        }

        ctx.fillStyle = "#a2a6b8";
        ctx.font = "bold 15px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText(dp.label, x + barWidth / 2, chartPaddingTop + chartHeight + 20);
    });

    return new Promise((resolve, reject) => {
        canvas.toBuffer((err, buf) => {
            if (err) reject(err);
            else resolve(buf);
        }, 'image/png', { compressionLevel: 3 });
    });
}

module.exports = { generateDailyMsgChart };
