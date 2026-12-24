/**
 * n8n Webhook Dispatcher Service
 * Dispatches structured, signed JSON events to tenant-configured n8n workflow URLs.
 */

const _communicationRepository_mod = require('../../repositories/communication.repository');


const communicationRepository = _communicationRepository_mod?.default || _communicationRepository_mod;
const _tenantRepository_mod = require('../../repositories/tenant.repository');

const tenantRepository = _tenantRepository_mod?.default || _tenantRepository_mod;
const _logger_mod = require('../../utils/logger');

const logger = _logger_mod?.default || _logger_mod;
const http = require('http');
const https = require('https');

class N8nWebhookService {
  /**
   * Dispatch structured event to n8n webhook
   */
  async dispatchEvent(tenantId, eventType, data = {}) {
    try {
      const config = await communicationRepository.getConfig(tenantId);
      if (!config.n8nEnabled) {
        return { success: false, message: 'n8n integration disabled for this tenant.' };
      }

      // Determine webhook destination URL (specific event override or base URL)
      const targetUrl =
        (config.n8nEventUrls && config.n8nEventUrls[eventType]) ||
        config.n8nBaseWebhookUrl;

      if (!targetUrl) {
        logger.debug(`No n8n webhook URL configured for event: ${eventType} in tenant: ${tenantId}`);
        return { success: false, message: 'No target n8n webhook URL defined.' };
      }

      const tenant = await tenantRepository.findById(tenantId);
      const traceId = `evt-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

      // Structured JSON payload designed for n8n Webhook Trigger Node
      const payload = {
        event: eventType.toLowerCase().replace(/_/g, '.'),
        eventType,
        timestamp: new Date().toISOString(),
        traceId,
        tenant: {
          id: tenant ? tenant.id : tenantId,
          code: tenant ? tenant.code : 'PORTAL',
          name: tenant ? tenant.name : 'RizeX EduCloud Tenant',
          instituteType: tenant ? tenant.instituteType : 'SCHOOL',
          subdomain: tenant ? tenant.subdomain : 'school',
        },
        data,
      };

      const payloadStr = JSON.stringify(payload);
      const isHttps = targetUrl.startsWith('https://');
      const client = isHttps ? https : http;

      // In local dev/test or mock domains, simulate delivery
      if (targetUrl.includes('rizexems.com') || process.env.NODE_ENV === 'test') {
        logger.info(`[n8n Webhook Simulator] Event ${eventType} -> ${targetUrl} (Trace: ${traceId})`);
        await communicationRepository.createLog({
          tenantId,
          channel: 'N8N_WEBHOOK',
          provider: 'N8N_WEBHOOK',
          eventType,
          recipient: targetUrl,
          messageBody: payloadStr,
          status: 'DELIVERED',
          responseCode: '200',
          rawResponse: { simulated: true, traceId },
        });

        return {
          success: true,
          traceId,
          targetUrl,
          simulated: true,
        };
      }

      // Live HTTP dispatch to n8n instance
      return new Promise((resolve) => {
        const urlObj = new URL(targetUrl);
        const req = client.request(
          {
            hostname: urlObj.hostname,
            port: urlObj.port || (isHttps ? 443 : 80),
            path: `${urlObj.pathname}${urlObj.search}`,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payloadStr),
              'X-RizeX-Event': eventType,
              'X-RizeX-Tenant': tenant ? tenant.code : tenantId,
              'X-N8N-Webhook-Secret': config.n8nWebhookSecret || 'rizex-webhook-secret',
            },
            timeout: 5000,
          },
          (res) => {
            let body = '';
            res.on('data', (d) => (body += d));
            res.on('end', async () => {
              const isSuccess = res.statusCode >= 200 && res.statusCode < 300;
              await communicationRepository.createLog({
                tenantId,
                channel: 'N8N_WEBHOOK',
                provider: 'N8N_WEBHOOK',
                eventType,
                recipient: targetUrl,
                messageBody: payloadStr,
                status: isSuccess ? 'DELIVERED' : 'FAILED',
                responseCode: String(res.statusCode),
                rawResponse: body ? body.substring(0, 1000) : null,
              });

              resolve({
                success: isSuccess,
                statusCode: res.statusCode,
                traceId,
              });
            });
          }
        );

        req.on('error', async (err) => {
          logger.warn(`n8n webhook dispatch error for ${targetUrl}:`, err.message);
          await communicationRepository.createLog({
            tenantId,
            channel: 'N8N_WEBHOOK',
            provider: 'N8N_WEBHOOK',
            eventType,
            recipient: targetUrl,
            messageBody: payloadStr,
            status: 'FAILED',
            errorMessage: err.message,
          });

          resolve({ success: false, error: err.message, traceId });
        });

        req.write(payloadStr);
        req.end();
      });
    } catch (error) {
      logger.error('Error in n8nWebhookService.dispatchEvent:', error);
      return { success: false, error: error.message };
    }
  }
}

export default new N8nWebhookService();
