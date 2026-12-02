const { recordFirewallLog } = require('../guard');

class AntiRaidQueue {
    constructor() {
        this.guildQueues = new Map();
        this.throttleDelayMs = 350;
        this.maxAttempts = 3;
    }

    enqueue(task) {
        const guildId = task.guildId || task.guild?.id;
        if (!guildId) return;

        if (!this.guildQueues.has(guildId)) {
            this.guildQueues.set(guildId, {
                tasks: [],
                processing: false
            });
        }

        const queueState = this.guildQueues.get(guildId);
        queueState.tasks.push({
            attempts: 0,
            guildId,
            ...task
        });

        if (!queueState.processing) {
            this.processQueue(guildId);
        }
    }

    async processQueue(guildId) {
        const queueState = this.guildQueues.get(guildId);
        if (!queueState || queueState.processing || queueState.tasks.length === 0) return;

        queueState.processing = true;

        while (queueState.tasks.length > 0) {
            const task = queueState.tasks.shift();
            task.attempts += 1;

            try {
                const { member, action, reason, guild, logDetails } = task;

                if (member && action !== 'none') {
                    if (action === 'ban') {
                        await member.ban({ deleteMessageSeconds: 3600, reason });
                    } else if (action === 'mute' || action === 'timeout') {
                        await member.timeout(24 * 60 * 60 * 1000, reason);
                    }
                }

                if (guild && logDetails) {
                    await recordFirewallLog(
                        guild.id,
                        action === 'ban' ? 'BAN' : (action === 'mute' ? 'MUTE' : 'VIOLATION'),
                        logDetails,
                        member?.id || task.memberId,
                        member?.user?.tag || task.userTag || 'Unknown',
                        guild
                    ).catch(() => {});
                }

                await this.sleep(this.throttleDelayMs);

            } catch (error) {
                console.error(`[ANTI-RAID QUEUE ERROR] Task failed (Attempt ${task.attempts}/${this.maxAttempts}):`, error.message || error);

                const isRateLimit = error.code === 429 || error.status === 429 || error.retryAfter !== undefined || (error.message && error.message.includes('429'));
                if (isRateLimit) {
                    const retryAfterMs = (error.retryAfter || error.rawError?.retry_after || 5) * 1000 + 100;
                    console.warn(`[ANTI-RAID QUEUE RATE-LIMIT 429] Backing off for ${retryAfterMs}ms before retrying task...`);
                    
                    queueState.tasks.unshift(task);
                    await this.sleep(retryAfterMs);
                    continue;
                }

                if (task.attempts < this.maxAttempts) {
                    queueState.tasks.unshift(task);
                    await this.sleep(1000);
                } else {
                    console.error(`[ANTI-RAID QUEUE DISCARDED] Giving up on task for member ${task.memberId || task.member?.id} after max attempts.`);
                }
            }
        }

        queueState.processing = false;
        if (queueState.tasks.length === 0) {
            this.guildQueues.delete(guildId);
        }
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

module.exports = new AntiRaidQueue();
