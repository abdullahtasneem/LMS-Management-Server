/**
 * WhatsApp Multi-Provider Service
 * Supports:
 * - Option A: Official Meta WhatsApp Business Cloud API (graph.facebook.com v20.0)
 * - Option B: n8n Webhook Bridge (JSON payload dispatch for Evolution API, WaSender, Twilio, Telegram)
 * - Sandbox: Safe simulated dispatch for local testing & demonstrations
 */

const _communicationRepository_mod = require('../../repositories/communication.repository');


const communicationRepository = _communicationRepository_mod?.default || _communicationRepository_mod;
const { formatBdPhoneNumber, isValidBdPhoneNumber } = require('../../utils/phoneFormatter');
const _logger_mod = require('../../utils/logger');

const logger = _logger_mod?.default || _logger_mod;
const https = require('https');
const http = require('http');

class WhatsAppService {
  /**
   * Send WhatsApp message via tenant configured provider (Meta Cloud API or n8n Bridge)
   * Automatically normalizes Bangladeshi phone numbers to international format: 8801XXXXXXXXX
   */
  async sendMessage(tenantId, { recipient, text, studentName, pdfUrl, templateName, components = [], eventType = 'CUSTOM_BROADCAST' }) {
    try {
      const config = await communicationRepository.getConfig(tenantId);
      if (!config.whatsappEnabled) {
        logger.warn(`WhatsApp service is disabled for tenant: ${tenantId}`);
        const errorMsg = 'WhatsApp service is disabled in tenant settings.';
        const log = await communicationRepository.createMessageLog({
          tenantId,
          channel: 'WHATSAPP',
          provider: config.whatsappProvider || 'DISABLED',
          eventType,
          recipient: recipient || 'N/A',
          studentName: studentName || null,
          messageBody: text || templateName || 'WhatsApp notification',
          pdfUrl: pdfUrl || null,
          status: 'FAILED',
          errorMessage: errorMsg,
          providerResponse: { error: errorMsg },
        });
        return { success: false, error: errorMsg, logId: log.id };
      }

      // Automatically format Bangladeshi phone number to international E.164: 8801XXXXXXXXX
      const formattedPhone = formatBdPhoneNumber(recipient, false);
      if (!isValidBdPhoneNumber(formattedPhone)) {
        logger.warn(`Invalid Bangladeshi phone number for WhatsApp: ${recipient}`);
        const errorMsg = `Invalid Bangladeshi phone number (${recipient}). Must be a valid 11-digit mobile number (e.g. 01712000001).`;
        const log = await communicationRepository.createMessageLog({
          tenantId,
          channel: 'WHATSAPP',
          provider: config.whatsappProvider || 'UNKNOWN',
          eventType,
          recipient: recipient || 'N/A',
          studentName: studentName || null,
          messageBody: text || templateName || 'WhatsApp notification',
          pdfUrl: pdfUrl || null,
          status: 'FAILED',
          errorMessage: errorMsg,
          providerResponse: { error: errorMsg },
        });
        return { success: false, error: errorMsg, logId: log.id };
      }

      const provider = config.whatsappProvider || 'META_CLOUD';

      // ----------------------------------------------------------------------
      // OPTION B: n8n Webhook Bridge
      // ----------------------------------------------------------------------
      if (provider === 'N8N_BRIDGE') {
        return await this.sendViaN8nBridge(tenantId, config, {
          phone: formattedPhone,
          studentName,
          text,
          pdfUrl,
          eventType,
        });
      }

      // ----------------------------------------------------------------------
      // OPTION A: Official Meta WhatsApp Business Cloud API (or Sandbox)
      // ----------------------------------------------------------------------
      return await this.sendViaMetaCloud(tenantId, config, {
        phone: formattedPhone,
        studentName,
        text,
        pdfUrl,
        templateName,
        components,
        eventType,
      });
    } catch (error) {
      logger.error('Error in WhatsAppService.sendMessage:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Option B: Send structured JSON payload to tenant's n8n Webhook Bridge
   */
  async sendViaN8nBridge(tenantId, config, { phone, studentName, text, pdfUrl, eventType }) {
    const targetUrl = config.whatsappN8nWebhookUrl || config.n8nBaseWebhookUrl;
    if (!targetUrl) {
      const errorMsg = 'n8n Webhook URL is not configured for WhatsApp bridge. Please set n8n Webhook URL in settings.';
      const log = await communicationRepository.createMessageLog({
        tenantId,
        channel: 'WHATSAPP',
        provider: 'N8N_BRIDGE',
        eventType,
        recipient: phone,
        studentName: studentName || null,
        messageBody: text || '',
        pdfUrl: pdfUrl || null,
        status: 'FAILED',
        errorMessage: errorMsg,
        providerResponse: { error: errorMsg },
      });
      return { success: false, error: errorMsg, logId: log.id };
    }

    // Required Step 10 structured payload for n8n Webhook
    const payload = {
      event: 'whatsapp.send',
      phone,
      student_name: studentName || 'শিক্ষার্থী',
      message: text || '',
      pdf_url: pdfUrl || null,
      tenant_id: tenantId,
      timestamp: new Date().toISOString(),
    };

    const isSimulated =
      targetUrl.includes('rizexems.com') ||
      targetUrl.includes('localhost') ||
      process.env.NODE_ENV === 'test';
    const traceId = `wamid.n8n.${Date.now()}.${Math.random().toString(36).substring(2, 8)}`;

    if (isSimulated) {
      logger.info(`[WhatsApp n8n Bridge Simulator] Dispatched to ${targetUrl} | Phone: ${phone}`);
      const mockResponse = {
        success: true,
        bridge: 'n8n_webhook',
        targetUrl,
        traceId,
        simulated: true,
        deliveredPayload: payload,
      };

      const log = await communicationRepository.createMessageLog({
        tenantId,
        channel: 'WHATSAPP',
        provider: 'N8N_BRIDGE',
        eventType,
        recipient: phone,
        studentName: studentName || null,
        messageBody: text || '',
        pdfUrl: pdfUrl || null,
        status: 'SENT',
        responseCode: '200',
        providerResponse: mockResponse,
      });

      return {
        success: true,
        provider: 'N8N_BRIDGE',
        messageId: traceId,
        recipient: phone,
        providerResponse: mockResponse,
        logId: log.id,
      };
    }

    // Live HTTP/HTTPS dispatch to n8n webhook
    return new Promise((resolve) => {
      try {
        const urlObj = new URL(targetUrl);
        const isHttps = urlObj.protocol === 'https:';
        const client = isHttps ? https : http;
        const payloadStr = JSON.stringify(payload);

        const req = client.request(
          {
            hostname: urlObj.hostname,
            port: urlObj.port || (isHttps ? 443 : 80),
            path: `${urlObj.pathname}${urlObj.search}`,
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payloadStr),
              'X-RizeX-Event': 'whatsapp.send',
              'X-RizeX-Tenant': tenantId,
              'X-N8N-Webhook-Secret': config.n8nWebhookSecret || 'rizex-webhook-secret',
            },
            timeout: 8000,
          },
          (res) => {
            let body = '';
            res.on('data', (d) => (body += d));
            res.on('end', async () => {
              const isSuccess = res.statusCode >= 200 && res.statusCode < 300;
              let parsedBody = null;
              try {
                parsedBody = JSON.parse(body);
              } catch (_) {
                parsedBody = { raw: body };
              }

              const providerResponse = {
                statusCode: res.statusCode,
                bridge: 'n8n_webhook',
                response: parsedBody,
              };

              const log = await communicationRepository.createMessageLog({
                tenantId,
                channel: 'WHATSAPP',
                provider: 'N8N_BRIDGE',
                eventType,
                recipient: phone,
                studentName: studentName || null,
                messageBody: text || '',
                pdfUrl: pdfUrl || null,
                status: isSuccess ? 'SENT' : 'FAILED',
                responseCode: String(res.statusCode),
                providerResponse,
                errorMessage: isSuccess ? null : `n8n webhook returned status ${res.statusCode}`,
              });

              resolve({
                success: isSuccess,
                provider: 'N8N_BRIDGE',
                messageId: traceId,
                recipient: phone,
                providerResponse,
                error: isSuccess ? null : `n8n returned HTTP ${res.statusCode}`,
                logId: log.id,
              });
            });
          }
        );

        req.on('error', async (err) => {
          logger.error('n8n WhatsApp bridge dispatch error:', err.message);
          const log = await communicationRepository.createMessageLog({
            tenantId,
            channel: 'WHATSAPP',
            provider: 'N8N_BRIDGE',
            eventType,
            recipient: phone,
            studentName: studentName || null,
            messageBody: text || '',
            pdfUrl: pdfUrl || null,
            status: 'FAILED',
            errorMessage: err.message,
            providerResponse: { error: err.message },
          });

          resolve({
            success: false,
            provider: 'N8N_BRIDGE',
            error: err.message,
            recipient: phone,
            logId: log.id,
          });
        });

        req.write(payloadStr);
        req.end();
      } catch (err) {
        resolve({ success: false, provider: 'N8N_BRIDGE', error: err.message });
      }
    });
  }

  /**
   * Option A: Official Meta WhatsApp Business Cloud API
   */
  async sendViaMetaCloud(tenantId, config, { phone, studentName, text, pdfUrl, templateName, components, eventType }) {
    const isSandbox =
      !config.whatsappToken ||
      config.whatsappToken === 'sandbox' ||
      config.smsProvider === 'SANDBOX' ||
      process.env.NODE_ENV === 'test' ||
      !config.whatsappPhoneId;

    const wamid = `wamid.HBgL${Date.now()}${Math.floor(Math.random() * 1000)}`;

    if (isSandbox) {
      logger.info(`[WhatsApp Cloud Simulator] Dispatched message to +${phone} | WAMID: ${wamid}`);
      const mockResponse = {
        messaging_product: 'whatsapp',
        contacts: [{ input: phone, wa_id: phone }],
        messages: [{ id: wamid, message_status: 'accepted' }],
        simulated: true,
      };

      const log = await communicationRepository.createMessageLog({
        tenantId,
        channel: 'WHATSAPP',
        provider: 'META_CLOUD',
        eventType,
        recipient: phone,
        studentName: studentName || null,
        messageBody: text || `[WhatsApp Template: ${templateName || 'Default'}]`,
        pdfUrl: pdfUrl || null,
        status: 'SENT',
        responseCode: wamid,
        providerResponse: mockResponse,
      });

      return {
        success: true,
        messageId: wamid,
        provider: 'META_CLOUD',
        recipient: phone,
        providerResponse: mockResponse,
        logId: log.id,
      };
    }

    // Live Meta WhatsApp Cloud API request
    const payloadObj = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: phone,
    };

    if (templateName) {
      payloadObj.type = 'template';
      payloadObj.template = {
        name: templateName,
        language: { code: 'bn' },
        components: components || [],
      };
    } else {
      payloadObj.type = 'text';
      payloadObj.text = { preview_url: true, body: text };
    }

    const payload = JSON.stringify(payloadObj);
    const phoneId = config.whatsappPhoneId;

    return new Promise((resolve) => {
      const req = https.request(
        {
          hostname: 'graph.facebook.com',
          path: `/v20.0/${phoneId}/messages`,
          method: 'POST',
          headers: {
            Authorization: `Bearer ${config.whatsappToken}`,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
          timeout: 8000,
        },
        (res) => {
          let body = '';
          res.on('data', (d) => (body += d));
          res.on('end', async () => {
            try {
              const parsed = JSON.parse(body);
              const isSuccess = res.statusCode >= 200 && res.statusCode < 300;
              const msgId = parsed.messages && parsed.messages[0] ? parsed.messages[0].id : wamid;

              const log = await communicationRepository.createMessageLog({
                tenantId,
                channel: 'WHATSAPP',
                provider: 'META_CLOUD',
                eventType,
                recipient: phone,
                studentName: studentName || null,
                messageBody: text || `Template: ${templateName}`,
                pdfUrl: pdfUrl || null,
                status: isSuccess ? 'SENT' : 'FAILED',
                responseCode: msgId,
                providerResponse: parsed,
                errorMessage: isSuccess ? null : (parsed.error?.message || `Meta API Error (${res.statusCode})`),
              });

              resolve({
                success: isSuccess,
                messageId: msgId,
                provider: 'META_CLOUD',
                recipient: phone,
                providerResponse: parsed,
                error: isSuccess ? null : (parsed.error?.message || `HTTP ${res.statusCode}`),
                logId: log.id,
              });
            } catch (err) {
              resolve({
                success: false,
                provider: 'META_CLOUD',
                error: 'Failed to parse WhatsApp Cloud API response',
              });
            }
          });
        }
      );

      req.on('error', async (err) => {
        logger.error('WhatsApp API request error:', err.message);
        const log = await communicationRepository.createMessageLog({
          tenantId,
          channel: 'WHATSAPP',
          provider: 'META_CLOUD',
          eventType,
          recipient: phone,
          studentName: studentName || null,
          messageBody: text || '',
          pdfUrl: pdfUrl || null,
          status: 'FAILED',
          errorMessage: err.message,
          providerResponse: { error: err.message },
        });

        resolve({ success: false, provider: 'META_CLOUD', error: err.message, recipient: phone, logId: log.id });
      });

      req.write(payload);
      req.end();
    });
  }

  normalizePhoneNumber(phone) {
    return formatBdPhoneNumber(phone, false);
  }
}

export default new WhatsAppService();
