// SmileCare Dental Clinic - Main Application (Version 3)
(function() {
    'use strict';

    // ============================================
    // CONFIGURATION & STATE
    // ============================================
    const CONFIG = {
        adminPassword: 'smilecare2025', // Change this in production!
        adminEmail: 'kamranferoz@yahoo.com',
        clinicName: 'SmileCare Dental Clinic',
        // Google Calendar Integration
        googleCalendar: {
            apiKey: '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', // Add your Google Calendar API key
            clientId: '', // Add your OAuth client ID
            calendarId: 'primary', // Calendar ID to use
            enabled: true // Set to true after configuring credentials
        },
        workingHours: {
            monday: { open: '08:00', close: '18:00', closed: false },
            tuesday: { open: '08:00', close: '18:00', closed: false },
            wednesday: { open: '08:00', close: '18:00', closed: false },
            thursday: { open: '08:00', close: '18:00', closed: false },
            friday: { open: '08:00', close: '18:00', closed: false },
            saturday: { open: '09:00', close: '14:00', closed: false },
            sunday: { open: '09:00', close: '14:00', closed: true }
        },
        timeSlots: {
            start: '08:00',
            end: '18:00',
            interval: 30
        },
        storageKeys: {
            appointments: 'smilecare_appointments',
            messages: 'smilecare_messages',
            contactMessages: 'smilecare_contact_messages',
            settings: 'smilecare_settings',
            adminAuth: 'smilecare_admin_auth'
        }
    };

    // State
    let state = {
        appointments: [],
        messages: [],
        contactMessages: [],
        settings: {},
        isAdminLoggedIn: false
    };

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================
    const $ = (selector, context = document) => context.querySelector(selector);
    const $$ = (selector, context = document) => [...context.querySelectorAll(selector)];

    function formatDate(dateStr) {
        const date = new Date(dateStr + 'T00:00:00');
        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    }

    function formatTime(timeStr) {
        const [hours, minutes] = timeStr.split(':');
        const h = parseInt(hours);
        const ampm = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 || 12;
        return `${h12}:${minutes} ${ampm}`;
    }

    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    function showToast(title, message, type = 'info') {
        const container = $('#toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <div class="toast-icon">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                    ${type === 'success' ? '<polyline points="20 6 9 17 4 12"/>' : ''}
                    ${type === 'error' ? '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>' : ''}
                    ${type === 'info' ? '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>' : ''}
                </svg>
            </div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close" aria-label="Dismiss">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                    <line x1="18" y1="6" x2="6" y2="18"/>
                    <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
            </button>
        `;
        toast.querySelector('.toast-close').addEventListener('click', () => toast.remove());
        container.appendChild(toast);
        setTimeout(() => toast.remove(), 5000);
    }

    function validateEmail(email) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    function validatePhone(phone) {
        return /^[\d\s\-\(\)\+]{10,}$/.test(phone);
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ============================================
    // STORAGE MANAGEMENT
    // ============================================
    function loadFromStorage() {
        try {
            state.appointments = JSON.parse(localStorage.getItem(CONFIG.storageKeys.appointments) || '[]');
            state.messages = JSON.parse(localStorage.getItem(CONFIG.storageKeys.messages) || '[]');
            state.contactMessages = JSON.parse(localStorage.getItem(CONFIG.storageKeys.contactMessages) || '[]');
            state.settings = JSON.parse(localStorage.getItem(CONFIG.storageKeys.settings) || '{}');
            state.isAdminLoggedIn = sessionStorage.getItem(CONFIG.storageKeys.adminAuth) === 'true';

            // Merge with defaults
            if (Object.keys(state.settings).length === 0) {
                state.settings = {
                    clinicName: CONFIG.clinicName,
                    clinicPhone: '(212) 555-0123',
                    clinicEmail: 'info@smilecaredental.com',
                    adminEmail: CONFIG.adminEmail,
                    clinicAddress: '123 Dental Care Avenue, Medical District, Suite 100, New York, NY 10001',
                    workingHours: CONFIG.workingHours,
                    timeSlots: CONFIG.timeSlots
                };
                saveSettings();
            } else {
                CONFIG.workingHours = state.settings.workingHours || CONFIG.workingHours;
                CONFIG.timeSlots = state.settings.timeSlots || CONFIG.timeSlots;
                CONFIG.adminEmail = state.settings.adminEmail || CONFIG.adminEmail;
            }
        } catch (e) {
            console.error('Failed to load from storage:', e);
        }
    }

    function saveAppointments() {
        localStorage.setItem(CONFIG.storageKeys.appointments, JSON.stringify(state.appointments));
    }

    function saveMessages() {
        localStorage.setItem(CONFIG.storageKeys.messages, JSON.stringify(state.messages));
    }

    function saveContactMessages() {
        localStorage.setItem(CONFIG.storageKeys.contactMessages, JSON.stringify(state.contactMessages));
    }

    function saveSettings() {
        localStorage.setItem(CONFIG.storageKeys.settings, JSON.stringify(state.settings));
    }

    // ============================================
    // NAVIGATION
    // ============================================
    function initNavigation() {
        const navToggle = $('.nav-toggle');
        const navMenu = $('.nav-menu');

        navToggle?.addEventListener('click', () => {
            const expanded = navToggle.getAttribute('aria-expanded') === 'true';
            navToggle.setAttribute('aria-expanded', !expanded);
            navMenu.classList.toggle('active');
        });

        // Close menu on link click
        $$('.nav-menu a').forEach(link => {
            link.addEventListener('click', () => {
                navToggle.setAttribute('aria-expanded', 'false');
                navMenu.classList.remove('active');
            });
        });

        // Smooth scroll for anchor links
        $$('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function(e) {
                const targetId = this.getAttribute('href');
                if (targetId === '#') return;
                const target = $(targetId);
                if (target) {
                    e.preventDefault();
                    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    // Focus for accessibility
                    target.focus({ preventScroll: true });
                }
            });
        });

        // Service card links - pre-select service in booking form
        $$('.service-link').forEach(link => {
            link.addEventListener('click', (e) => {
                const service = link.dataset.service;
                if (service) {
                    // Store in sessionStorage to pre-select on booking page
                    sessionStorage.setItem('prefill_service', service);
                }
            });
        });
    }

    // ============================================
    // HERO STATS ANIMATION
    // ============================================
    function animateStats() {
        $$('.stat-number').forEach(el => {
            const target = parseFloat(el.dataset.count);
            const isDecimal = target % 1 !== 0;
            const duration = 2000;
            const start = performance.now();

            function update(currentTime) {
                const elapsed = currentTime - start;
                const progress = Math.min(elapsed / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                const current = target * eased;
                if (isDecimal) {
                    el.textContent = current.toFixed(1);
                } else {
                    el.textContent = Math.floor(current).toLocaleString();
                }
                if (progress < 1) {
                    requestAnimationFrame(update);
                } else {
                    el.textContent = isDecimal ? target.toFixed(1) : target.toLocaleString();
                }
            }
            requestAnimationFrame(update);
        });
    }

    // Intersection observer for stats animation
    const statsObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                animateStats();
                statsObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.5 });

    // ============================================
    // BOOKING FORM
    // ============================================
    function initBookingForm() {
        const form = $('#booking-form');
        const dateInput = $('#appointment-date');
        const timeSelect = $('#appointment-time');
        const serviceSelect = $('#service');

        if (!form) return;

        // Set minimum date to today
        const today = new Date().toISOString().split('T')[0];
        dateInput.min = today;

        // Pre-fill service from service card click
        const prefillService = sessionStorage.getItem('prefill_service');
        if (prefillService && serviceSelect) {
            const option = $$('#service option').find(opt => opt.text.includes(prefillService));
            if (option) {
                serviceSelect.value = option.value;
                sessionStorage.removeItem('prefill_service');
            }
        }

        // Generate time slots based on settings
        function generateTimeSlots(dateStr) {
            const date = new Date(dateStr + 'T00:00:00');
            const dayName = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
            const hours = CONFIG.workingHours[dayName];

            if (!hours || hours.closed) {
                return [];
            }

            const slots = [];
            const [startH, startM] = hours.open.split(':').map(Number);
            const [endH, endM] = hours.close.split(':').map(Number);
            const interval = CONFIG.timeSlots.interval || 30;

            let currentMinutes = startH * 60 + startM;
            const endMinutes = endH * 60 + endM;

            while (currentMinutes < endMinutes) {
                const h = Math.floor(currentMinutes / 60);
                const m = currentMinutes % 60;
                const timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
                slots.push(timeStr);
                currentMinutes += interval;
            }

            return slots;
        }

        // Populate time slots when date changes
        dateInput.addEventListener('change', () => {
            const dateStr = dateInput.value;
            if (!dateStr) {
                timeSelect.innerHTML = '<option value="">Select date first</option>';
                timeSelect.disabled = true;
                return;
            }

            const slots = generateTimeSlots(dateStr);
            if (slots.length === 0) {
                timeSelect.innerHTML = '<option value="">No available slots this day</option>';
                timeSelect.disabled = true;
                showToast('Closed', 'We are closed on this day. Please select another date.', 'info');
            } else {
                timeSelect.innerHTML = '<option value="">Select a time</option>' +
                    slots.map(slot => `<option value="${slot}">${formatTime(slot)}</option>`).join('');
                timeSelect.disabled = false;
            }
        });

        // Form validation
        function validateField(field) {
            const errorEl = field.parentElement.querySelector('.error-message');
            let isValid = true;
            let message = '';

            if (field.hasAttribute('required') && !field.value.trim()) {
                isValid = false;
                const label = field.previousElementSibling?.textContent?.replace('*', '').trim() || 'This field';
                message = `${label} is required`;
            } else if (field.type === 'email' && field.value && !validateEmail(field.value)) {
                isValid = false;
                message = 'Please enter a valid email address';
            } else if (field.type === 'tel' && field.value && !validatePhone(field.value)) {
                isValid = false;
                message = 'Please enter a valid phone number';
            } else if (field.tagName === 'SELECT' && field.hasAttribute('required') && !field.value) {
                isValid = false;
                message = 'Please select an option';
            }

            if (errorEl) {
                errorEl.textContent = message;
            }
            field.setAttribute('aria-invalid', !isValid);
            return isValid;
        }

        // Real-time validation
        $$('#booking-form input, #booking-form select, #booking-form textarea').forEach(field => {
            field.addEventListener('blur', () => validateField(field));
            field.addEventListener('input', () => {
                if (field.getAttribute('aria-invalid') === 'true') {
                    validateField(field);
                }
            });
        });

        // Form submission
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            let isValid = true;
            $$('#booking-form input[required], #booking-form select[required]').forEach(field => {
                if (!validateField(field)) isValid = false;
            });

            if (!isValid) {
                showToast('Validation Error', 'Please fix the errors above', 'error');
                return;
            }

            const submitBtn = form.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting...';

            // Create appointment object
            const appointment = {
                id: generateId(),
                service: serviceSelect.value,
                serviceLabel: serviceSelect.options[serviceSelect.selectedIndex].text,
                dentist: $('#preferred-dentist').value || 'Any',
                dentistLabel: $('#preferred-dentist').options[$('#preferred-dentist').selectedIndex]?.text || 'Any available',
                date: dateInput.value,
                time: timeSelect.value,
                name: $('#patient-name').value.trim(),
                email: $('#patient-email').value.trim(),
                phone: $('#patient-phone').value.trim(),
                patientType: $('#patient-type').value,
                notes: $('#patient-notes').value.trim(),
                status: 'pending',
                createdAt: new Date().toISOString()
            };

            // Save appointment
            state.appointments.unshift(appointment);
            saveAppointments();

            // Send email notification (simulated)
            await sendAppointmentEmail(appointment);

            // Reset form
            form.reset();
            timeSelect.innerHTML = '<option value="">Select date first</option>';
            timeSelect.disabled = true;

            showToast('Appointment Requested', `We'll contact you within 24 hours to confirm your ${appointment.serviceLabel.toLowerCase()}.`, 'success');

            submitBtn.disabled = false;
            submitBtn.textContent = originalText;

            // Refresh admin panel if open (on admin page)
            if (state.isAdminLoggedIn && typeof renderAppointments === 'function') {
                renderAppointments();
            }
        });
    }

    // ============================================
    // CONTACT FORM
    // ============================================
    function initContactForm() {
        const form = $('#contact-form');
        if (!form) return;

        function validateField(field) {
            const errorEl = field.parentElement.querySelector('.error-message');
            let isValid = true;
            let message = '';

            if (field.hasAttribute('required') && !field.value.trim()) {
                isValid = false;
                const label = field.previousElementSibling?.textContent?.replace('*', '').trim() || 'This field';
                message = `${label} is required`;
            } else if (field.type === 'email' && field.value && !validateEmail(field.value)) {
                isValid = false;
                message = 'Please enter a valid email address';
            } else if (field.tagName === 'SELECT' && field.hasAttribute('required') && !field.value) {
                isValid = false;
                message = 'Please select an option';
            }

            if (errorEl) {
                errorEl.textContent = message;
            }
            field.setAttribute('aria-invalid', !isValid);
            return isValid;
        }

        $$('#contact-form input, #contact-form select, #contact-form textarea').forEach(field => {
            field.addEventListener('blur', () => validateField(field));
            field.addEventListener('input', () => {
                if (field.getAttribute('aria-invalid') === 'true') {
                    validateField(field);
                }
            });
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            let isValid = true;
            $$('#contact-form input[required], #contact-form select[required], #contact-form textarea[required]').forEach(field => {
                if (!validateField(field)) isValid = false;
            });

            if (!isValid) {
                showToast('Validation Error', 'Please fix the errors above', 'error');
                return;
            }

            const submitBtn = form.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Sending...';

            const contactMessage = {
                id: generateId(),
                name: $('#contact-name').value.trim(),
                email: $('#contact-email').value.trim(),
                subject: $('#contact-subject').value,
                subjectLabel: $('#contact-subject').options[$('#contact-subject').selectedIndex].text,
                message: $('#contact-message').value.trim(),
                timestamp: new Date().toISOString(),
                status: 'unread'
            };

            state.contactMessages.unshift(contactMessage);
            saveContactMessages();

            // Send email notification (simulated)
            await sendContactEmail(contactMessage);

            form.reset();
            showToast('Message Sent', 'Thank you for contacting us. We\'ll respond within 24 hours.', 'success');

            submitBtn.disabled = false;
            submitBtn.textContent = originalText;
        });
    }

    // ============================================
    // EMAIL NOTIFICATIONS (Simulated)
    // ============================================
    async function sendAppointmentEmail(appointment) {
        const emailData = {
            to: CONFIG.adminEmail,
            subject: `New Appointment Request - ${appointment.name}`,
            body: `
New appointment request received:

Patient: ${appointment.name}
Email: ${appointment.email}
Phone: ${appointment.phone}
Service: ${appointment.serviceLabel}
Preferred Dentist: ${appointment.dentistLabel}
Date: ${formatDate(appointment.date)}
Time: ${formatTime(appointment.time)}
Patient Type: ${appointment.patientType === 'new' ? 'New Patient' : 'Returning Patient'}
Notes: ${appointment.notes || 'None'}

Please contact the patient to confirm this appointment.
            `.trim(),
            timestamp: new Date().toISOString()
        };

        const emailLog = JSON.parse(localStorage.getItem('smilecare_email_log') || '[]');
        emailLog.unshift(emailData);
        localStorage.setItem('smilecare_email_log', JSON.stringify(emailLog.slice(0, 100)));

        console.log('📧 Email sent to admin:', emailData);
        return Promise.resolve();
    }

    async function sendChatMessageToEmail(messageData) {
        const emailData = {
            to: CONFIG.adminEmail,
            subject: `Chat Message from ${messageData.name || 'Visitor'}`,
            body: `
New chat message received:

Name: ${messageData.name || 'Anonymous'}
Email: ${messageData.email || 'Not provided'}
Message: ${messageData.message}
Timestamp: ${new Date(messageData.timestamp).toLocaleString()}
            `.trim(),
            timestamp: new Date().toISOString()
        };

        const emailLog = JSON.parse(localStorage.getItem('smilecare_email_log') || '[]');
        emailLog.unshift(emailData);
        localStorage.setItem('smilecare_email_log', JSON.stringify(emailLog.slice(0, 100)));

        console.log('📧 Chat email sent to admin:', emailData);
        return Promise.resolve();
    }

    async function sendContactEmail(messageData) {
        const emailData = {
            to: CONFIG.adminEmail,
            subject: `Contact Form: ${messageData.subjectLabel} - ${messageData.name}`,
            body: `
New contact form submission:

Name: ${messageData.name}
Email: ${messageData.email}
Subject: ${messageData.subjectLabel}
Message: ${messageData.message}
Timestamp: ${new Date(messageData.timestamp).toLocaleString()}
            `.trim(),
            timestamp: new Date().toISOString()
        };

        const emailLog = JSON.parse(localStorage.getItem('smilecare_email_log') || '[]');
        emailLog.unshift(emailData);
        localStorage.setItem('smilecare_email_log', JSON.stringify(emailLog.slice(0, 100)));

        console.log('📧 Contact email sent to admin:', emailData);
        return Promise.resolve();
    }

    // ============================================
    // CHATBOT
    // ============================================
    function initChatbot() {
        const chatMessages = $('#chat-messages');
        const chatForm = $('#chat-form');
        const chatInput = $('#chat-input');
        const chatToggle = $('.chat-toggle');
        const chatWidget = $('#chat-widget');
        const chatQuickReplies = $('#chat-quick-replies');

        if (!chatMessages || !chatForm || !chatInput || !chatToggle || !chatWidget) return;

        let isChatOpen = true;

        // Chat responses database
        const botResponses = {
            greeting: [
                "Hello! I'm SmileBot, your dental assistant. How can I help you today?",
                "Hi there! Welcome to SmileCare Dental. What can I do for you?",
                "Hello! Thanks for visiting SmileCare. How may I assist you?"
            ],
            services: {
                keywords: ['service', 'treatment', 'procedure', 'offer', 'do you do'],
                response: `We offer a full range of dental services:
• **General Dentistry** - Check-ups, cleanings, fillings, preventive care
• **Cosmetic Dentistry** - Whitening, veneers, bonding, smile makeovers
• **Orthodontics** - Braces, clear aligners, early intervention
• **Dental Implants** - Permanent tooth replacement
• **Emergency Care** - Same-day appointments for urgent issues
• **Pediatric Dentistry** - Gentle care for children

Which service interests you?`
            },
            booking: {
                keywords: ['book', 'appointment', 'schedule', 'visit', 'see a dentist'],
                response: `I'd be happy to help you book an appointment! You can:
1. Use our booking form below (scroll to the "Book Appointment" section)
2. Call us at (212) 555-0123
3. Email appointments@smilecaredental.com

Would you like me to scroll you to the booking form?`
            },
            hours: {
                keywords: ['hour', 'open', 'close', 'time', 'when are you'],
                response: `Our office hours are:
📅 **Mon - Fri:** 8:00 AM - 6:00 PM
📅 **Saturday:** 9:00 AM - 2:00 PM
📅 **Sunday:** Closed

For emergencies after hours, call our emergency line: (212) 555-0124`
            },
            insurance: {
                keywords: ['insurance', 'payment', 'cost', 'price', 'financing', 'pay', 'bill'],
                response: `We accept most major dental insurance plans and offer flexible payment options:
• **Insurance:** We're in-network with Delta Dental, Cigna, MetLife, Aetna, and more
• **Financing:** Interest-free payment plans available through CareCredit
• **Membership Plan:** Our SmileCare Savings Plan for uninsured patients
• **Payment Methods:** Cash, check, credit cards, HSA/FSA

For specific coverage questions, please call our billing department at (212) 555-0123.`
            },
            emergency: {
                keywords: ['emergency', 'urgent', 'pain', 'toothache', 'broken', 'chipped', 'knocked out'],
                response: `🚨 **Dental Emergency?** We offer same-day emergency appointments!

Call our emergency line now: **(212) 555-0124**

Common emergencies we treat:
• Severe toothache or abscess
• Broken/chipped/cracked teeth
• Knocked-out tooth
• Lost filling or crown
• Swelling or infection
• Dental trauma

If you're experiencing a life-threatening emergency, please call 911 or go to the nearest ER.`
            },
            location: {
                keywords: ['where', 'location', 'address', 'find', 'directions'],
                response: `📍 **Find Us At:**
123 Dental Care Avenue
Medical District, Suite 100
New York, NY 10001

We're in the Medical District building, easily accessible by subway (6 train to Medical Center) and major bus routes. Free parking available in our garage.`
            },
            doctors: {
                keywords: ['doctor', 'dentist', 'dr', 'physician', 'specialist', 'who'],
                response: `Our wonderful team of specialists:

👩‍⚕️ **Dr. Sarah Smith** - General & Cosmetic Dentistry (15+ years)
👨‍⚕️ **Dr. Michael Chen** - Orthodontics (12+ years)
👩‍⚕️ **Dr. Priya Patel** - Oral Surgery & Implants (10+ years)
👨‍⚕️ **Dr. James Williams** - Pediatric Dentistry (8+ years)

All our doctors are board-certified and committed to continuing education.`
            },
            default: [
                "I'm not sure I understand. Could you rephrase that?",
                "That's a great question! Let me connect you with our team for a detailed answer.",
                "I don't have that information handy. Would you like me to help you with booking, services, hours, or something else?"
            ]
        };

        function getBotResponse(userMessage) {
            const msg = userMessage.toLowerCase();

            // Check for keyword matches
            for (const [key, data] of Object.entries(botResponses)) {
                if (key === 'greeting' || key === 'default') continue;
                if (data.keywords.some(kw => msg.includes(kw))) {
                    return data.response;
                }
            }

            // Check for greeting
            if (/^(hi|hello|hey|good morning|good afternoon|good evening)/i.test(msg)) {
                return botResponses.greeting[Math.floor(Math.random() * botResponses.greeting.length)];
            }

            return botResponses.default[Math.floor(Math.random() * botResponses.default.length)];
        }

        function addMessage(content, isUser = false, isHTML = false) {
            const messageDiv = document.createElement('div');
            messageDiv.className = `message ${isUser ? 'user-message' : 'bot-message'}`;
            messageDiv.innerHTML = `
                <div class="message-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="${isUser ? 16 : 20}" height="${isUser ? 16 : 20}">
                        ${isUser ? '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>' : '<circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>'}
                    </svg>
                </div>
                <div class="message-content">${isHTML ? content : `<p>${escapeHtml(content)}</p>`}</div>
            `;
            chatMessages.appendChild(messageDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;
            return messageDiv;
        }

        function showQuickReplies() {
            if (!chatQuickReplies) return;
            chatQuickReplies.innerHTML = `
                <button class="quick-reply" data-reply="services" type="button">Services</button>
                <button class="quick-reply" data-reply="booking" type="button">Book Appointment</button>
                <button class="quick-reply" data-reply="hours" type="button">Office Hours</button>
                <button class="quick-reply" data-reply="insurance" type="button">Insurance</button>
                <button class="quick-reply" data-reply="emergency" type="button">Emergency</button>
            `;
        }

        // ============================================
        // BOOKING FLOW
        // ============================================
        function startBookingFlow(initialMessage) {
            // Store initial state for the booking flow
            const bookingState = {
                step: 'service',
                service: null,
                preferredDentist: null,
                date: null,
                time: null,
                name: null,
                email: null,
                phone: null,
                patientType: 'new',
                notes: ''
            };

            // Determine service based on initial message
            const msgLower = initialMessage.toLowerCase();
            if (msgLower.includes('general') || msgLower.includes('checkup') || msgLower.includes('clean')) {
                bookingState.service = 'general';
                bookingState.serviceLabel = 'General Dentistry';
            } else if (msgLower.includes('cosmetic') || msgLower.includes('whiten') || msgLower.includes('veneer')) {
                bookingState.service = 'cosmetic';
                bookingState.serviceLabel = 'Cosmetic Dentistry';
            } else if (msgLower.includes('orthodontics') || msgLower.includes('braces') || msgLower.includes('align')) {
                bookingState.service = 'orthodontics';
                bookingState.serviceLabel = 'Orthodontics';
            } else if (msgLower.includes('implant') || msgLower.includes('implant')) {
                bookingState.service = 'implants';
                bookingState.serviceLabel = 'Dental Implants';
            } else if (msgLower.includes('emergency') || msgLower.includes('urgent') || msgLower.includes('pain')) {
                bookingState.service = 'emergency';
                bookingState.serviceLabel = 'Emergency Care';
            } else if (msgLower.includes('pediatric') || msgLower.includes('child')) {
                bookingState.service = 'pediatric';
                bookingState.serviceLabel = 'Pediatric Dentistry';
            } else {
                bookingState.service = '';
                bookingState.serviceLabel = '';
            }

            // Show first step - select service if not determined
            if (!bookingState.service) {
                const typingDiv = document.createElement('div');
                typingDiv.className = 'message bot-message';
                typingDiv.innerHTML = `
                    <div class="message-avatar" aria-hidden="true">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                            <circle cx="12" cy="12" r="10"/>
                            <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                            <line x1="12" y1="17" x2="12.01" y2="17"/>
                        </svg>
                    </div>
                    <div class="message-content">
                        <p>I'd be happy to help you book an appointment!</p>
                        <p>First, which service do you need?</p>
                    </div>
                `;
                chatMessages.appendChild(typingDiv);
                chatMessages.scrollTop = chatMessages.scrollHeight;

                // Add service quick replies
                chatQuickReplies.innerHTML = `
                    <button class="quick-reply" data-reply="general" type="button">General Dentistry</button>
                    <button class="quick-reply" data-reply="cosmetic" type="button">Cosmetic Dentistry</button>
                    <button class="quick-reply" data-reply="orthodontics" type="button">Orthodontics</button>
                    <button class="quick-reply" data-reply="emergency" type="button">Emergency Care</button>
                    <button class="quick-reply" data-reply="pediatric" type="button">Pediatric Dentistry</button>
                    <button class="quick-reply" data-reply="other" type="button">Other</button>
                `;

                // Store booking state
                storeBookingState(bookingState);
                return;
            }

            // Continue to next step based on current step
            switch (bookingState.step) {
                case 'service':
                    // Already handled above, move to dentist
                    bookingState.step = 'dentist';
                    showDentistOptions(bookingState);
                    break;
                case 'dentist':
                    selectDentist(bookingState);
                    break;
                case 'date':
                    selectDate(bookingState);
                    break;
                case 'time':
                    confirmAppointment(bookingState);
                    break;
                case 'confirm':
                    finalizeAppointment(bookingState);
                    break;
            }
        }

        function storeBookingState(state) {
            // Store in sessionStorage for this conversation
            sessionStorage.setItem('smilecare_booking_state', JSON.stringify(state));
        }

        function getBookingState() {
            return JSON.parse(sessionStorage.getItem('smilecare_booking_state') || '{}');
        }

        function showDentistOptions(bookingState) {
            const typingDiv = document.createElement('div');
            typingDiv.className = 'message bot-message';
            typingDiv.innerHTML = `
                <div class="message-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="message-content">
                    <p>Great! Which dentist would you prefer?</p>
                    <p>Our specialists:</p>
                    <ul>
                        <li>Dr. Sarah Smith - General &amp; Cosmetic</li>
                        <li>Dr. Michael Chen - Orthodontics</li>
                        <li>Dr. Priya Patel - Implants &amp; Surgery</li>
                        <li>Dr. James Williams - Pediatric</li>
                    </ul>
                </div>
            `;
            chatMessages.appendChild(typingDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;

            // Add dentist quick replies
            chatQuickReplies.innerHTML = `
                <button class="quick-reply" data-reply="dr-smith" type="button">Dr. Sarah Smith</button>
                <button class="quick-reply" data-reply="dr-chen" type="button">Dr. Michael Chen</button>
                <button class="quick-reply" data-reply="dr-patel" type="button">Dr. Priya Patel</button>
                <button class="quick-reply" data-reply="dr-williams" type="button">Dr. James Williams</button>
                <button class="quick-reply" data-reply="any" type="button">Any available dentist</button>
            `;
        }

        function selectDentist(bookingState) {
            // This will be called when user clicks a dentist quick reply
            // We need to handle this in the click listener
            storeBookingState(bookingState);
        }

        function handleDentistSelection(reply) {
            const bookingState = getBookingState();
            if (reply === 'any') {
                bookingState.preferredDentist = 'Any available';
                bookingState.dentistLabel = 'Any available dentist';
            } else {
                const dentistMap = {
                    'dr-smith': 'Dr. Sarah Smith',
                    'dr-chen': 'Dr. Michael Chen',
                    'dr-patel': 'Dr. Priya Patel',
                    'dr-williams': 'Dr. James Williams'
                };
                bookingState.preferredDentist = dentistMap[reply] || 'Any available';
                bookingState.dentistLabel = dentistMap[reply] || 'Any available dentist';
            }
            bookingState.step = 'date';
            storeBookingState(bookingState);
            showDateOptions(bookingState);
        }

        function showDateOptions(bookingState) {
            const typingDiv = document.createElement('div');
            typingDiv.className = 'message bot-message';
            typingDiv.innerHTML = `
                <div class="message-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="message-content">
                    <p>Which date would you prefer?</p>
                    <p>Please select a date below:</p>
                </div>
            `;
            chatMessages.appendChild(typingDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;

            // Generate and show date options
            const today = new Date();
            const dates = [];
            for (let i = 0; i < 7; i++) { // Next 7 days
                const date = new Date(today);
                date.setDate(today.getDate() + i);
                const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
                const monthDay = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                dates.push({ date: date.toISOString().split('T')[0], label: `${dayName}, ${monthDay}` });
            }

            chatQuickReplies.innerHTML = `
                ${dates.map(d => `<button class="quick-reply" data-reply="${d.date}" type="button">${d.label}</button>`).join('')}
                <button class="quick-reply" data-reply="custom" type="button">Custom date</button>
            `;
        }

        function handleDateSelection(reply) {
            const bookingState = getBookingState();
            if (reply !== 'custom') {
                bookingState.date = reply;
            }
            bookingState.step = 'time';
            storeBookingState(bookingState);
            showTimeOptions(bookingState);
        }

        function showTimeOptions(bookingState) {
            const typingDiv = document.createElement('div');
            typingDiv.className = 'message bot-message';
            typingDiv.innerHTML = `
                <div class="message-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="message-content">
                    <p>What time works best for you?</p>
                    <p>Available time slots will be generated based on the selected date and your chosen dentist.</p>
                </div>
            `;
            chatMessages.appendChild(typingDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;

            // Generate time slots - simplified for chat
            const date = bookingState.date ? new Date(bookingState.date + 'T00:00:00') : new Date();
            const dayName = date.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
            const hours = CONFIG.workingHours[dayName];

            let timeOptions = [];
            if (hours && !hours.closed) {
                const [startH, startM] = hours.open.split(':').map(Number);
                const [endH, endM] = hours.close.split(':').map(Number);
                const interval = CONFIG.timeSlots.interval || 30;

                let currentMinutes = startH * 60 + startM;
                const endMinutes = endH * 60 + endM;

                while (currentMinutes < endMinutes) {
                    const h = Math.floor(currentMinutes / 60);
                    const m = currentMinutes % 60;
                    timeOptions.push(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
                    currentMinutes += interval;
                }
            }

            chatQuickReplies.innerHTML = `
                ${timeOptions.slice(0, 8).map(t => `<button class="quick-reply" data-reply="${t}" type="button">${t}</button>`).join('')}
                ${timeOptions.length > 8 ? `<button class="quick-reply" data-reply="other" type="button">More times...</button>` : ''}
            `;
        }

        function handleTimeSelection(reply) {
            const bookingState = getBookingState();
            bookingState.time = reply;
            bookingState.step = 'confirm';
            storeBookingState(bookingState);
            confirmAppointment(bookingState);
        }

        function confirmAppointment(bookingState) {
            const typingDiv = document.createElement('div');
            typingDiv.className = 'message bot-message';
            typingDiv.innerHTML = `
                <div class="message-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="message-content">
                    <p>Please confirm your appointment details:</p>
                    <p><strong>Service:</strong> ${bookingState.serviceLabel || 'Not selected'}</p>
                    <p><strong>Dentist:</strong> ${bookingState.dentistLabel || 'Not selected'}</p>
                    <p><strong>Date:</strong> ${bookingState.date ? new Date(bookingState.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'Not selected'}</p>
                    <p><strong>Time:</strong> ${bookingState.time || 'Not selected'}</p>
                    <p><strong>Patient Type:</strong> ${bookingState.patientType}</p>
                </div>
            `;
            chatMessages.appendChild(typingDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;

            chatQuickReplies.innerHTML = `
                <button class="quick-reply" data-reply="confirm-yes" type="button">Yes, book this appointment</button>
                <button class="quick-reply" data-reply="confirm-no" type="button">No, change details</button>
            `;
        }

        function finalizeAppointment(bookingState) {
            // Create the appointment object
            const appointment = {
                id: generateId(),
                service: bookingState.service || 'general',
                serviceLabel: bookingState.serviceLabel || 'General Dentistry',
                dentist: bookingState.preferredDentist || 'Any',
                dentistLabel: bookingState.dentistLabel || 'Any available',
                date: bookingState.date || '',
                time: bookingState.time || '',
                name: bookingState.name || '',
                email: bookingState.email || '',
                phone: bookingState.phone || '',
                patientType: bookingState.patientType,
                notes: bookingState.notes || '',
                status: 'pending',
                createdAt: new Date().toISOString()
            };

            // Save appointment
            state.appointments.unshift(appointment);
            saveAppointments();

            // Show success message
            const typingDiv = document.createElement('div');
            typingDiv.className = 'message bot-message';
            typingDiv.innerHTML = `
                <div class="message-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="message-content">
                    <p>🎉 Your appointment has been booked!</p>
                    <p>We'll confirm your appointment via phone or email within 24 hours.</p>
                    <p>Appointment details:</p>
                    <ul>
                        <li>Service: ${bookingState.serviceLabel || 'General Dentistry'}</li>
                        <li>Dentist: ${bookingState.dentistLabel || 'Any available'}</li>
                        <li>Date: ${bookingState.date ? new Date(bookingState.date).toLocaleDateString('en-US') : 'N/A'}</li>
                        <li>Time: ${bookingState.time || 'N/A'}</li>
                    </ul>
                </div>
            `;
            chatMessages.appendChild(typingDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;

            // Store chat message for admin
            state.messages.unshift({
                id: generateId(),
                name: 'Chat Visitor',
                email: 'unknown',
                message: 'Booked appointment through chat',
                botResponse: 'Appointment booked successfully',
                timestamp: new Date().toISOString(),
                status: 'unread'
            });
            saveMessages();

            // Send email notification
            sendChatMessageToEmail({
                name: 'Chat Visitor',
                email: 'unknown',
                message: `Appointment booked: ${bookingState.serviceLabel} on ${bookingState.date} at ${bookingState.time} with ${bookingState.dentistLabel}`,
                timestamp: new Date().toISOString()
            });

            // Add to Google Calendar if enabled
            if (CONFIG.googleCalendar.enabled && CONFIG.googleCalendar.apiKey && CONFIG.googleCalendar.clientId) {
                addToGoogleCalendar(bookingState).then(() => {
                    showToast('Success', 'Appointment added to Google Calendar', 'success');
                }).catch(err => {
                    console.error('Google Calendar error:', err);
                    showToast('Warning', 'Appointment booked but could not sync to Google Calendar', 'info');
                });
            }

            if (state.isAdminLoggedIn && typeof renderAppointments === 'function') {
                renderAppointments();
            }

            // Reset booking state and show quick replies
            sessionStorage.removeItem('smilecare_booking_state');
            showQuickReplies();
        }

        // ============================================
        // GOOGLE CALENDAR INTEGRATION
        // ============================================
        async function addToGoogleCalendar(bookingState) {
            // Check if Google API client is loaded
            if (typeof gapi === 'undefined' || !gapi.client) {
                throw new Error('Google API client not loaded');
            }

            // Initialize Google Calendar API
            await gapi.client.init({
                apiKey: CONFIG.googleCalendar.apiKey,
                clientId: CONFIG.googleCalendar.clientId,
                discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest'],
                scope: 'https://www.googleapis.com/auth/calendar.events'
            });

            // Check if user is signed in
            const authInstance = gapi.auth2.getAuthInstance();
            if (!authInstance.isSignedIn.get()) {
                await authInstance.signIn();
            }

            // Create event
            const startDateTime = `${bookingState.date}T${bookingState.time}:00`;
            const endDateTime = addMinutes(startDateTime, 60); // 1 hour default

            const event = {
                summary: `${bookingState.serviceLabel} Appointment`,
                description: `Appointment booked via SmileCare Chatbot\nDentist: ${bookingState.dentistLabel}\nService: ${bookingState.serviceLabel}\nPatient Type: ${bookingState.patientType}`,
                start: {
                    dateTime: startDateTime,
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
                },
                end: {
                    dateTime: endDateTime,
                    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
                },
                attendees: [
                    { email: CONFIG.adminEmail }
                ],
                reminders: {
                    useDefault: false,
                    overrides: [
                        { method: 'email', minutes: 24 * 60 }, // 1 day before
                        { method: 'popup', minutes: 30 } // 30 minutes before
                    ]
                }
            };

            const response = await gapi.client.calendar.events.insert({
                calendarId: CONFIG.googleCalendar.calendarId,
                resource: event,
                sendUpdates: 'all'
            });

            // Store Google Calendar event ID with appointment
            const appointment = state.appointments[0];
            if (appointment) {
                appointment.googleCalendarEventId = response.result.id;
                appointment.googleCalendarHtmlLink = response.result.htmlLink;
                saveAppointments();
            }

            return response.result;
        }

        function addMinutes(dateTimeStr, minutes) {
            const date = new Date(dateTimeStr);
            date.setMinutes(date.getMinutes() + minutes);
            return date.toISOString().slice(0, 16); // YYYY-MM-DDTHH:MM
        }

        function continueBookingFlow(bookingState, message) {
            const msg = message.toLowerCase();

            // Determine next step based on current step
            switch (bookingState.step) {
                case 'service':
                    // Already handled above, determine service from message
                    if (/general|checkup|clean/.test(msg)) {
                        bookingState.service = 'general';
                        bookingState.serviceLabel = 'General Dentistry';
                    } else if (/cosmetic|whiten|veneer/.test(msg)) {
                        bookingState.service = 'cosmetic';
                        bookingState.serviceLabel = 'Cosmetic Dentistry';
                    } else if (/orthodontics|braces|align/.test(msg)) {
                        bookingState.service = 'orthodontics';
                        bookingState.serviceLabel = 'Orthodontics';
                    } else if (/implants?|implant/.test(msg)) {
                        bookingState.service = 'implants';
                        bookingState.serviceLabel = 'Dental Implants';
                    } else if (/emergency|urgent|pain/.test(msg)) {
                        bookingState.service = 'emergency';
                        bookingState.serviceLabel = 'Emergency Care';
                    } else if (/pediatric|child/.test(msg)) {
                        bookingState.service = 'pediatric';
                        bookingState.serviceLabel = 'Pediatric Dentistry';
                    } else if (/other/.test(msg)) {
                        bookingState.service = 'other';
                        bookingState.serviceLabel = 'Other Service';
                    }
                    bookingState.step = 'dentist';
                    storeBookingState(bookingState);
                    showDentistOptions(bookingState);
                    break;

                case 'dentist':
                    // Handle dentist selection from text response
                    const dentistMap = {
                        'dr smith': 'Dr. Sarah Smith',
                        'dr. smith': 'Dr. Sarah Smith',
                        'michael chen': 'Dr. Michael Chen',
                        'dr chen': 'Dr. Michael Chen',
                        'dr. chen': 'Dr. Michael Chen',
                        'priya patel': 'Dr. Priya Patel',
                        'dr patel': 'Dr. Priya Patel',
                        'dr. patel': 'Dr. Priya Patel',
                        'james williams': 'Dr. James Williams',
                        'dr williams': 'Dr. James Williams',
                        'dr. williams': 'Dr. James Williams',
                        'any': 'Any available'
                    };

                    if (dentistMap[msg]) {
                        bookingState.preferredDentist = dentistMap[msg];
                        bookingState.dentistLabel = dentistMap[msg];
                    }
                    bookingState.step = 'date';
                    storeBookingState(bookingState);
                    showDateOptions(bookingState);
                    break;

                case 'date':
                    // Handle date from text - extract ISO date
                    const dateMatch = msg.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})|(\d{4}-\d{2}-\d{2})/);
                    if (dateMatch) {
                        let dateStr;
                        if (dateMatch[4]) {
                            dateStr = dateMatch[4]; // Already YYYY-MM-DD
                        } else {
                            // Handle MM/DD/YY or MM/DD/YYYY
                            const month = parseInt(dateMatch[1]);
                            const day = parseInt(dateMatch[2]);
                            const year = dateMatch[3].length === 2 ? 2000 + parseInt(dateMatch[3]) : parseInt(dateMatch[3]);
                            dateStr = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
                        }
                        bookingState.date = dateStr;
                    }
                    bookingState.step = 'time';
                    storeBookingState(bookingState);
                    showTimeOptions(bookingState);
                    break;

                case 'time':
                    // Handle time from text
                    const timeMatch = msg.match(/(\d{1,2}):?(\d{0,2})\s?(am|pm)?/i);
                    if (timeMatch) {
                        let hour = parseInt(timeMatch[1]);
                        const minute = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
                        const ampm = timeMatch[3];

                        if (ampm && ampm.toLowerCase() === 'pm' && hour < 12) {
                            hour += 12;
                        } else if (ampm && ampm.toLowerCase() === 'am' && hour === 12) {
                            hour = 0;
                        }

                        const paddedHour = hour.toString().padStart(2, '0');
                        const paddedMinute = minute.toString().padStart(2, '0');
                        bookingState.time = `${paddedHour}:${paddedMinute}`;
                    }
                    bookingState.step = 'confirm';
                    storeBookingState(bookingState);
                    confirmAppointment(bookingState);
                    break;
            }

            return 'Got it! I\'ll continue with your appointment booking.';
        }

        function handleUserMessage(message, startBooking = false) {
            if (!message.trim()) return;

            addMessage(message, true);
            chatInput.value = '';
            chatQuickReplies.innerHTML = '';

            // Show typing indicator
            const typingDiv = document.createElement('div');
            typingDiv.className = 'message bot-message typing-indicator';
            typingDiv.innerHTML = `
                <div class="message-avatar" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="20" height="20">
                        <circle cx="12" cy="12" r="10"/>
                        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="message-content"><div class="typing-dots"><span></span><span></span><span></span></div></div>
            `;
            chatMessages.appendChild(typingDiv);
            chatMessages.scrollTop = chatMessages.scrollHeight;

            // Simulate bot thinking
            setTimeout(() => {
                typingDiv.remove();

                // If we're in the middle of a booking flow, continue it
                if (startBooking === true) {
                    // This means we already started collecting booking info
                    // and the user is responding to our questions
                    const response = continueBookingFlow(startBooking.data, message);
                    addMessage(response, false, true);
                    showQuickReplies();

                    // Store chat message for admin
                    state.messages.unshift({
                        id: generateId(),
                        name: 'Chat Visitor',
                        email: 'unknown',
                        message: message,
                        botResponse: response,
                        timestamp: new Date().toISOString(),
                        status: 'unread'
                    });
                    saveMessages();

                    // Send email notification for chat
                    sendChatMessageToEmail({
                        name: 'Chat Visitor',
                        email: 'unknown',
                        message: message,
                        timestamp: new Date().toISOString()
                    });

                    if (state.isAdminLoggedIn && typeof renderMessages === 'function') {
                        renderMessages();
                    }
                    return;
                }

                // Normal flow - check for booking request
                const msgLower = message.toLowerCase();

                // Check if user wants to book
                if (/^book|schedule|appointment/i.test(msgLower)) {
                    startBookingFlow(message);
                    return;
                }

                const response = getBotResponse(message);
                addMessage(response, false, true);
                showQuickReplies();

                // Store chat message for admin
                state.messages.unshift({
                    id: generateId(),
                    name: 'Chat Visitor',
                    email: 'unknown',
                    message: message,
                    botResponse: response,
                    timestamp: new Date().toISOString(),
                    status: 'unread'
                });
                saveMessages();

                // Send email notification for chat
                sendChatMessageToEmail({
                    name: 'Chat Visitor',
                    email: 'unknown',
                    message: message,
                    timestamp: new Date().toISOString()
                });

                if (state.isAdminLoggedIn && typeof renderMessages === 'function') {
                    renderMessages();
                }
            }, 800 + Math.random() * 500);
        }

        // Quick reply buttons (attached to chatQuickReplies container where buttons are rendered)
        chatQuickReplies?.addEventListener('click', (e) => {
            const quickReply = e.target.closest('.quick-reply');
            if (quickReply) {
                const reply = quickReply.dataset.reply;

                // Check if we're in a booking flow
                const bookingState = getBookingState();
                const inBookingFlow = bookingState && bookingState.step;

                const responses = {
                    services: 'What services do you offer?',
                    booking: 'I want to book an appointment',
                    hours: 'What are your office hours?',
                    insurance: 'Do you accept insurance?',
                    emergency: 'I have a dental emergency',
                };

                // Handle "booking" quick reply - always restart flow
                if (reply === 'booking') {
                    sessionStorage.removeItem('smilecare_booking_state');
                    handleUserMessage('I want to book an appointment');
                    return;
                }

                if (inBookingFlow) {
                    // Continue existing booking flow based on current step
                    const msg = responses[reply] || reply;
                    if (bookingState.step === 'service') {
                        // Service selection
                        continueBookingFlow(bookingState, reply);
                    } else if (bookingState.step === 'dentist') {
                        // Dentist selection
                        handleDentistSelection(reply);
                    } else if (bookingState.step === 'date') {
                        // Date selection
                        handleDateSelection(reply);
                    } else if (bookingState.step === 'time') {
                        // Time selection
                        handleTimeSelection(reply);
                    } else if (bookingState.step === 'confirm') {
                        // Confirmation
                        if (reply === 'confirm-yes') {
                            finalizeAppointment(bookingState);
                        } else {
                            // Reset and restart
                            sessionStorage.removeItem('smilecare_booking_state');
                            startBookingFlow('I want to book an appointment');
                        }
                    }
                } else {
                    // Normal flow - not in booking
                    handleUserMessage(responses[reply] || reply);
                }
            }
        });

        // Chat form submission
        chatForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const message = chatInput.value.trim();
            if (message) {
                handleUserMessage(message);
            }
        });

        // Chat toggle
        chatToggle.addEventListener('click', () => {
            isChatOpen = !isChatOpen;
            chatWidget.classList.toggle('collapsed', !isChatOpen);
            chatToggle.setAttribute('aria-expanded', isChatOpen);
            chatToggle.querySelector('svg').style.transform = isChatOpen ? 'rotate(0deg)' : 'rotate(180deg)';

            // Clear booking state when chat is closed
            if (!isChatOpen) {
                sessionStorage.removeItem('smilecare_booking_state');
            }
        });

        // Initial welcome message and quick replies
        setTimeout(() => {
            const welcomeMsg = botResponses.greeting[0];
            addMessage(welcomeMsg, false, true);
            showQuickReplies();
        }, 500);
    }

    // ============================================
    // ADMIN PAGE (Separate admin.html)
    // ============================================
    function initAdminPage() {
        const adminLogin = $('#admin-login');
        const adminDashboard = $('#admin-dashboard');
        const adminForm = $('#admin-form');
        const adminPassword = $('#admin-password');
        const logoutBtn = $('#logout-btn');

        if (!adminLogin || !adminDashboard || !adminForm) return;

        // Check if already logged in (from sessionStorage)
        if (state.isAdminLoggedIn) {
            showAdminDashboard();
        }

        // Login form
        adminForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const password = adminPassword.value;

            if (password === CONFIG.adminPassword) {
                state.isAdminLoggedIn = true;
                sessionStorage.setItem(CONFIG.storageKeys.adminAuth, 'true');
                showAdminDashboard();
                showToast('Welcome', 'Admin access granted', 'success');
                adminPassword.value = '';
            } else {
                showToast('Access Denied', 'Incorrect password', 'error');
                adminPassword.value = '';
            }
        });

        function showAdminDashboard() {
            adminLogin.hidden = true;
            adminDashboard.hidden = false;
            renderAppointments();
            renderMessages();
            renderContactMessages();
            renderSettings();
        }

        function hideAdminDashboard() {
            state.isAdminLoggedIn = false;
            sessionStorage.removeItem(CONFIG.storageKeys.adminAuth);
            adminLogin.hidden = false;
            adminDashboard.hidden = true;
            showToast('Logged Out', 'Admin session ended', 'info');
        }

        // Logout button
        logoutBtn?.addEventListener('click', hideAdminDashboard);

        // Tab switching
        $$('.admin-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const targetId = tab.getAttribute('aria-controls');
                $$('.admin-tab').forEach(t => {
                    t.classList.remove('active');
                    t.setAttribute('aria-selected', 'false');
                    t.setAttribute('tabindex', '-1');
                });
                $$('.admin-panel').forEach(p => p.hidden = true);

                tab.classList.add('active');
                tab.setAttribute('aria-selected', 'true');
                tab.removeAttribute('tabindex');
                const target = $(`#${targetId}`);
                if (target) target.hidden = false;
            });
        });

        // Status filter
        $('#status-filter')?.addEventListener('change', renderAppointments);
    }

    function renderAppointments() {
        const tbody = $('#appointments-body');
        const filter = $('#status-filter')?.value || 'all';

        if (!tbody) return;

        let appointments = state.appointments;
        if (filter !== 'all') {
            appointments = appointments.filter(a => a.status === filter);
        }

        if (appointments.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 40px; color: var(--fg-muted);">No appointments found</td></tr>`;
            return;
        }

        tbody.innerHTML = appointments.map(appt => `
            <tr data-id="${appt.id}">
                <td>${formatDate(appt.date)}</td>
                <td>${formatTime(appt.time)}</td>
                <td>
                    <strong>${escapeHtml(appt.name)}</strong><br>
                    <small style="color: var(--fg-muted);">${escapeHtml(appt.email)}</small>
                </td>
                <td>${escapeHtml(appt.serviceLabel)}</td>
                <td>${escapeHtml(appt.dentistLabel)}</td>
                <td><span class="status-badge ${appt.status}">${appt.status}</span></td>
                <td>
                    <div class="action-buttons">
                        ${appt.status === 'pending' ? `
                            <button class="action-btn confirm" data-action="confirm" data-id="${appt.id}" title="Confirm appointment">Confirm</button>
                            <button class="action-btn cancel" data-action="cancel" data-id="${appt.id}" title="Cancel appointment">Cancel</button>
                        ` : ''}
                        ${appt.status === 'confirmed' ? `
                            <button class="action-btn confirm" data-action="complete" data-id="${appt.id}" title="Mark complete">Complete</button>
                            <button class="action-btn cancel" data-action="cancel" data-id="${appt.id}" title="Cancel appointment">Cancel</button>
                        ` : ''}
                        <button class="action-btn view" data-action="view" data-id="${appt.id}" title="View details">View</button>
                    </div>
                </td>
            </tr>
        `).join('');

        // Add event listeners to action buttons
        $$('#appointments-body .action-btn').forEach(btn => {
            btn.addEventListener('click', handleAppointmentAction);
        });
    }

    function handleAppointmentAction(e) {
        const action = e.target.dataset.action;
        const id = e.target.dataset.id;
        const appointment = state.appointments.find(a => a.id === id);

        if (!appointment) return;

        switch (action) {
            case 'confirm':
                appointment.status = 'confirmed';
                showToast('Confirmed', `Appointment for ${appointment.name} confirmed`, 'success');
                break;
            case 'complete':
                appointment.status = 'completed';
                showToast('Completed', `Appointment marked as complete`, 'success');
                break;
            case 'cancel':
                if (confirm(`Cancel appointment for ${appointment.name}?`)) {
                    appointment.status = 'cancelled';
                    showToast('Cancelled', `Appointment cancelled`, 'info');
                }
                break;
            case 'view':
                showAppointmentDetails(appointment);
                break;
        }

        saveAppointments();
        renderAppointments();
    }

    function showAppointmentDetails(appt) {
        const details = `
Appointment Details:
-------------------
Patient: ${appt.name}
Email: ${appt.email}
Phone: ${appt.phone}
Service: ${appt.serviceLabel}
Dentist: ${appt.dentistLabel}
Date: ${formatDate(appt.date)}
Time: ${formatTime(appt.time)}
Patient Type: ${appt.patientType === 'new' ? 'New Patient' : 'Returning Patient'}
Status: ${appt.status}
Notes: ${appt.notes || 'None'}
Created: ${new Date(appt.createdAt).toLocaleString()}
        `;
        alert(details);
    }

    function renderMessages() {
        const tbody = $('#messages-body');
        if (!tbody) return;

        if (state.messages.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 40px; color: var(--fg-muted);">No messages yet</td></tr>`;
            return;
        }

        tbody.innerHTML = state.messages.map(msg => `
            <tr data-id="${msg.id}" class="${msg.status === 'unread' ? 'unread' : ''}">
                <td>${new Date(msg.timestamp).toLocaleString()}</td>
                <td>${escapeHtml(msg.name)}</td>
                <td>${escapeHtml(msg.email)}</td>
                <td style="max-width: 300px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(msg.message)}</td>
                <td><span class="status-badge ${msg.status}">${msg.status}</span></td>
            </tr>
        `).join('');

        // Mark as read on click
        $$('#messages-body tr').forEach(row => {
            row.addEventListener('click', () => {
                const id = row.dataset.id;
                const msg = state.messages.find(m => m.id === id);
                if (msg && msg.status === 'unread') {
                    msg.status = 'read';
                    saveMessages();
                    renderMessages();
                }
            });
        });
    }

    function renderContactMessages() {
        const tbody = $('#contact-messages-body');
        if (!tbody) return;

        if (state.contactMessages.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 40px; color: var(--fg-muted);">No contact messages yet</td></tr>`;
            return;
        }

        tbody.innerHTML = state.contactMessages.map(msg => `
            <tr data-id="${msg.id}" class="${msg.status === 'unread' ? 'unread' : ''}">
                <td>${new Date(msg.timestamp).toLocaleString()}</td>
                <td>${escapeHtml(msg.name)}</td>
                <td>${escapeHtml(msg.email)}</td>
                <td>${escapeHtml(msg.subjectLabel)}</td>
                <td><span class="status-badge ${msg.status}">${msg.status}</span></td>
            </tr>
        `).join('');

        // Mark as read on click
        $$('#contact-messages-body tr').forEach(row => {
            row.addEventListener('click', () => {
                const id = row.dataset.id;
                const msg = state.contactMessages.find(m => m.id === id);
                if (msg && msg.status === 'unread') {
                    msg.status = 'read';
                    saveContactMessages();
                    renderContactMessages();
                }
            });
        });
    }

    function renderSettings() {
        // Populate clinic info
        const clinicNameEl = $('#clinic-name');
        const clinicPhoneEl = $('#clinic-phone');
        const clinicEmailEl = $('#clinic-email');
        const adminEmailEl = $('#admin-email');
        const clinicAddressEl = $('#clinic-address');

        if (clinicNameEl) clinicNameEl.value = state.settings.clinicName || '';
        if (clinicPhoneEl) clinicPhoneEl.value = state.settings.clinicPhone || '';
        if (clinicEmailEl) clinicEmailEl.value = state.settings.clinicEmail || '';
        if (adminEmailEl) adminEmailEl.value = state.settings.adminEmail || '';
        if (clinicAddressEl) clinicAddressEl.value = state.settings.clinicAddress || '';

        // Populate working hours
        const hoursGrid = $('#hours-grid');
        if (hoursGrid) {
            const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            const dayLabels = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

            hoursGrid.innerHTML = days.map((day, i) => {
                const hours = state.settings.workingHours?.[day] || CONFIG.workingHours[day];
                return `
                    <div class="hour-row">
                        <label for="hours-${day}">${dayLabels[i]}</label>
                        <input type="checkbox" id="hours-${day}-closed" name="hours[${day}][closed]" ${hours.closed ? 'checked' : ''} data-day="${day}" data-field="closed">
                        <input type="time" id="hours-${day}-open" name="hours[${day}][open]" value="${hours.open}" ${hours.closed ? 'disabled' : ''} data-day="${day}" data-field="open">
                        <span style="color: var(--fg-muted);">-</span>
                        <input type="time" id="hours-${day}-close" name="hours[${day}][close]" value="${hours.close}" ${hours.closed ? 'disabled' : ''} data-day="${day}" data-field="close">
                    </div>
                `;
            }).join('');

            // Add event listeners for closed checkboxes
            $$('#hours-grid input[type="checkbox"]').forEach(cb => {
                cb.addEventListener('change', (e) => {
                    const day = e.target.dataset.day;
                    const closed = e.target.checked;
                    $$(`#hours-grid input[data-day="${day}"][data-field]`).forEach(input => {
                        input.disabled = closed;
                    });
                });
            });
        }

        // Populate time slots
        const slotStartEl = $('#slot-start');
        const slotEndEl = $('#slot-end');
        const slotIntervalEl = $('#slot-interval');

        if (slotStartEl) slotStartEl.value = state.settings.timeSlots?.start || CONFIG.timeSlots.start;
        if (slotEndEl) slotEndEl.value = state.settings.timeSlots?.end || CONFIG.timeSlots.end;
        if (slotIntervalEl) slotIntervalEl.value = state.settings.timeSlots?.interval || CONFIG.timeSlots.interval;
    }

    // Settings form submission
    const settingsForm = $('#settings-form');
    if (settingsForm) {
        settingsForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const formData = new FormData(e.target);
            const newSettings = {
                clinicName: formData.get('clinicName'),
                clinicPhone: formData.get('clinicPhone'),
                clinicEmail: formData.get('clinicEmail'),
                adminEmail: formData.get('adminEmail'),
                clinicAddress: formData.get('clinicAddress'),
                workingHours: {},
                timeSlots: {
                    start: formData.get('slotStart'),
                    end: formData.get('slotEnd'),
                    interval: parseInt(formData.get('slotInterval'))
                }
            };

            // Parse working hours
            const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
            days.forEach(day => {
                newSettings.workingHours[day] = {
                    open: formData.get(`hours[${day}][open]`) || '08:00',
                    close: formData.get(`hours[${day}][close]`) || '18:00',
                    closed: formData.get(`hours[${day}][closed]`) === 'on'
                };
            });

            state.settings = newSettings;
            saveSettings();

            // Update CONFIG
            CONFIG.workingHours = newSettings.workingHours;
            CONFIG.timeSlots = newSettings.timeSlots;
            CONFIG.adminEmail = newSettings.adminEmail;

            showToast('Saved', 'Settings updated successfully', 'success');
        });
    }

    // ============================================
    // INITIALIZATION
    // ============================================
    function init() {
        loadFromStorage();

        // Detect which page we're on
        const isAdminPage = window.location.pathname.includes('admin.html');
        const isMainPage = !isAdminPage;

        if (isMainPage) {
            initNavigation();
            initBookingForm();
            initContactForm();
            initChatbot();

            // Observe hero stats for animation
            const heroStats = $('.about-stats');
            if (heroStats) {
                statsObserver.observe(heroStats);
            }
        }

        if (isAdminPage) {
            initAdminPage();
        }

        // Add loading state removal
        document.body.classList.add('loaded');

        console.log('🦷 SmileCare Dental Clinic website initialized', isAdminPage ? '(Admin Page)' : '(Main Page)');
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();