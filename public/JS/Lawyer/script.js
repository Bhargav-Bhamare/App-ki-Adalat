// ==========================================
// LAWYER DASHBOARD - COMPLETE FUNCTIONALITY
// ==========================================
let calendarMonth = new Date();

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, character => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
}

// Initialize dashboard on page load
document.addEventListener('DOMContentLoaded', function() {
    loadLawyerProfile();
    loadDashboardData();
    updateCurrentDate();
    setInterval(updateCurrentDate, 60000); // Update date every minute
    console.log('NyaayDrishti Advocate Dashboard Loaded Successfully');
});

// ==========================================
// 1. LOAD LAWYER PROFILE
// ==========================================
async function loadLawyerProfile() {
    try {
        const response = await fetch('/api/dashboard-data');
        if (!response.ok) throw new Error('Failed to fetch profile');
        
        const data = await response.json();
        const lawyer = data.lawyer;
        
        // Update welcome message and avatar
        document.getElementById('lawyerName').textContent = `Adv. ${lawyer.name}`;
        document.getElementById('advocateName').value = lawyer.name;
        document.getElementById('advocateEmail').value = lawyer.email;
        document.getElementById('advocateMobile').value = lawyer.mobile || '';
        document.getElementById('advocateEnrollment').value = lawyer.barCouncilNumber || '';
        document.getElementById('advocateCourts').value = (lawyer.courts || []).join(', ');
        document.getElementById('vakalatnamaValidity').value = lawyer.vakalatnamaValidity
            ? new Date(lawyer.vakalatnamaValidity).toLocaleDateString()
            : 'Not recorded';
        
        // Set user initials
        const initials = lawyer.name.split(' ').map(n => n[0]).join('').toUpperCase();
        document.getElementById('userInitials').textContent = initials.substring(0, 2);
        
        // Store lawyer data for later use
        window.currentLawyer = lawyer;
    } catch (error) {
        console.error('Error loading profile:', error);
        document.getElementById('lawyerName').textContent = 'Advocate';
    }
}

// ==========================================
// 2. LOAD DASHBOARD DATA
// ==========================================
async function loadDashboardData() {
    try {
        const response = await fetch('/api/dashboard-data');
        if (!response.ok) throw new Error('Failed to fetch dashboard data');
        
        const data = await response.json();
        loadRecentCases((data.cases || []).slice(0, 2));
        const stats = data.statistics || {};
        const statIds = ['todaysHearings', 'upcomingThisWeek', 'awaitingOrders', 'pendingFilings', 'adjournments'];
        statIds.forEach((key, index) => {
            const value = document.querySelectorAll('#dashboard .summary-card .card-value')[index];
            if (value) value.textContent = stats[key] || 0;
        });
        
        // Store all cases for filtering
        window.allCases = data.cases || [];
        window.allNotifications = data.notifications || [];
        window.allDefects = data.defects || [];
        updateAnalytics();
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        const recentCases = document.getElementById('recentCases');
        if (recentCases) recentCases.textContent = 'Unable to load cases. Please refresh and try again.';
    }
}

// Load recent cases
function loadRecentCases(cases) {
    const container = document.getElementById('recentCases');
    if (!container) return;
    if (!cases.length) {
        container.innerHTML = '<p>No cases have been filed for this account.</p>';
        return;
    }
    container.innerHTML = cases.map(item => `
        <div class="case-card" data-case-number="${escapeHtml(item.caseNumber)}">
            <div class="case-header">
                <div>
                    <div class="case-number">${escapeHtml(item.caseNumber)}</div>
                    <div class="case-court">${escapeHtml(item.court || item.courtType || '')}</div>
                </div>
                <span class="priority-indicator priority-${escapeHtml(item.priority)}"></span>
            </div>
            <div class="case-details">
                <div class="case-detail-item"><div class="detail-label">Stage</div><div class="detail-value">${escapeHtml(item.stage)}</div></div>
                <div class="case-detail-item"><div class="detail-label">Next Hearing</div><div class="detail-value">${escapeHtml(item.nextHearing)}</div></div>
                <div class="case-detail-item"><div class="detail-label">Time Slot</div><div class="detail-value">${escapeHtml(item.timeSlot)}</div></div>
                <div class="case-detail-item"><div class="detail-label">Status</div><span class="status-badge">${escapeHtml(item.status)}</span></div>
            </div>
        </div>
    `).join('');
    container.querySelectorAll('.case-card').forEach(card =>
        card.addEventListener('click', () => openCaseDetail(card.dataset.caseNumber))
    );
}

// ==========================================
// 3. SECTION NAVIGATION
// ==========================================
        // Navigation
        function showSection(sectionId) {
            document.querySelectorAll('.content-section').forEach(section => {
                section.classList.add('hidden');
            });
            const targetSection = document.getElementById(sectionId);
            if (targetSection) {
                targetSection.classList.remove('hidden');
            }

            document.querySelectorAll('.sidebar-menu a').forEach(link => {
                link.classList.remove('active');
            });
            const activeLink = Array.from(document.querySelectorAll('.sidebar-menu a'))
                .find(link => link.getAttribute('onclick')?.includes(`showSection('${sectionId}'`));
            if (activeLink) activeLink.classList.add('active');

            // Load cases when My Cases section is shown
            if (sectionId === 'my-cases') {
                loadAllCases();
            }
            
            // Load section-specific data
            loadSectionData(sectionId);
        }
        
        async function loadSectionData(sectionId) {
            switch(sectionId) {
                case 'today-matters':
                    await loadTodayMatters();
                    break;
                case 'notifications':
                    await loadNotifications();
                    break;
                case 'defects':
                    await loadDefects();
                    break;
                case 'calendar':
                    initializeCalendar();
                    break;
                case 'analytics':
                    updateAnalytics();
                    break;
            }
        }


        // Load all cases
        async function loadAllCases() {
            try {
                const response = await fetch('/api/cases');
                if (!response.ok) throw new Error('Failed to fetch cases');
                
                const data = await response.json();
                displayCases(data.cases);
                window.allCases = data.cases;
            } catch (error) {
                console.error('Error loading cases:', error);
                if (window.allCases) {
                    displayCases(window.allCases);
                }
            }
        }
        
        function displayCases(cases) {
            const casesList = document.getElementById('allCasesList');
            if (!casesList) return;
            if (!cases.length) {
                casesList.innerHTML = '<p>No cases have been filed for this account.</p>';
                return;
            }
            casesList.innerHTML = cases.map(c => `
                <div class="case-card" data-case-number="${escapeHtml(c.caseNumber)}">
                    <div class="case-header">
                        <div>
                            <div class="case-number">${escapeHtml(c.caseNumber)}</div>
                            <div class="case-court">${escapeHtml(c.court || c.courtType || '')}</div>
                        </div>
                        <span class="priority-indicator priority-${c.priority}"></span>
                    </div>
                    <div class="case-details">
                        <div class="case-detail-item">
                            <div class="detail-label">Stage</div>
                            <div class="detail-value">${escapeHtml(c.stage)}</div>
                        </div>
                        <div class="case-detail-item">
                            <div class="detail-label">Next Hearing</div>
                            <div class="detail-value">${escapeHtml(c.nextHearing || 'Not scheduled')}</div>
                        </div>
                        <div class="case-detail-item">
                            <div class="detail-label">Time Slot</div>
                            <div class="detail-value">${escapeHtml(c.timeSlot)}</div>
                        </div>
                        <div class="case-detail-item">
                            <div class="detail-label">Status</div>
                            <span class="status-badge">${escapeHtml(c.status)}</span>
                        </div>
                    </div>
                    <div class="case-actions">
                        <button class="btn btn-primary" data-case-action="ready">Mark Ready</button>
                        <button class="btn btn-outline" data-case-action="upload">Upload Doc</button>
                    </div>
                </div>
            `).join('');
            casesList.querySelectorAll('.case-card').forEach(card => {
                card.addEventListener('click', () => openCaseDetail(card.dataset.caseNumber));
            });
            casesList.querySelectorAll('[data-case-action]').forEach(button => {
                button.addEventListener('click', event => {
                    event.stopPropagation();
                    const card = button.closest('.case-card');
                    if (button.dataset.caseAction === 'ready') markReadiness(card.dataset.caseNumber);
                    else uploadDocument(card.dataset.caseNumber);
                });
            });
        }
        
        // Filter cases
        function filterCases() {
            const searchTerm = document.getElementById('caseSearch')?.value.toLowerCase() || '';
            const courtFilter = document.getElementById('courtFilter')?.value || '';
            const stageFilter = document.getElementById('stageFilter')?.value || '';
            const priorityFilter = document.getElementById('priorityFilter')?.value || '';
            
            let filtered = window.allCases || [];
            
            if (searchTerm) {
                filtered = filtered.filter(c => 
                    String(c.caseNumber || '').toLowerCase().includes(searchTerm) ||
                    String(c.petitioner || '').toLowerCase().includes(searchTerm) ||
                    String(c.respondent || '').toLowerCase().includes(searchTerm)
                );
            }
            
            if (courtFilter) {
                filtered = filtered.filter(c => String(c.court || c.courtType || '').toLowerCase().includes(courtFilter));
            }
            
            if (stageFilter) {
                filtered = filtered.filter(c => String(c.stage || '').toLowerCase() === stageFilter);
            }
            
            if (priorityFilter) {
                filtered = filtered.filter(c => c.priority === priorityFilter);
            }
            
            displayCases(filtered);
        }

        // Modal Functions
        function openCaseDetail(caseNumber) {
            const caseData = (window.allCases || []).find(c => c.caseNumber === caseNumber);
            if (!caseData) {
                alert('Case data not found');
                return;
            }
            
            const modal = document.getElementById('caseDetailModal');
            if (modal) {
                // Update modal title
                modal.querySelector('.modal-title').textContent = `Case Details - ${caseData.caseNumber}`;
                
                // Update case details
                const detailLabels = modal.querySelectorAll('.case-detail-item');
                if (detailLabels.length >= 4) {
                    // Case Type
                    detailLabels[0].querySelector('.detail-value').textContent = caseData.caseType || 'N/A';
                    // Current Stage
                    detailLabels[1].querySelector('.detail-value').textContent = caseData.stage || 'N/A';
                    // Court Type
                    detailLabels[2].querySelector('.detail-value').textContent = caseData.courtType || 'N/A';
                    // Filed On (nextHearingDate)
                    const filedDate = caseData.nextHearingDate ? new Date(caseData.nextHearingDate).toLocaleDateString() : 'N/A';
                    detailLabels[3].querySelector('.detail-value').textContent = filedDate;
                }
                
                // Update parties info
                const partySection = Array.from(modal.querySelectorAll('.section')).find(s => 
                    s.textContent.includes('Parties & Advocates')
                );
                if (partySection) {
                    const paragraphs = partySection.querySelectorAll('p');
                    if (paragraphs.length >= 3) {
                        paragraphs[0].textContent = `Petitioner: ${caseData.petitioner || 'N/A'}`;
                        paragraphs[1].textContent = `Respondent: ${caseData.respondent || 'N/A'}`;
                        paragraphs[2].textContent = `Status: ${caseData.status || 'N/A'}`;
                    }
                }
                
                modal.style.display = 'block';
            }
        }

        function closeModal(modalId) {
            const modal = document.getElementById(modalId);
            if (modal) {
                modal.style.display = 'none';
            }
        }
        
        // Close modal when clicking outside
        window.addEventListener('click', function(event) {
            if (event.target.classList.contains('modal')) {
                event.target.style.display = 'none';
            }
        });

        // Action Functions
        function markReadiness(caseNumber) {
            const caseItem = (window.allCases || []).find(item => item.caseNumber === caseNumber);
            if (!caseItem) return alert('Case not found. Refresh the case list and try again.');
            fetch(`/api/cases/${caseItem._id}/readiness`, { method: 'POST' })
                .then(async response => {
                    const result = await response.json();
                    if (!response.ok) throw new Error(result.error || 'Unable to update readiness');
                    caseItem.readinessStatus = result.readinessStatus;
                    alert(`Case ${caseNumber} marked ready.`);
                })
                .catch(error => alert(`Unable to update case readiness: ${error.message}`));
        }

        function uploadDocument(caseNumber) {
            alert(`Document upload is not configured for this service (case ${caseNumber}).`);
        }
        
        // Notifications
        async function loadNotifications() {
            try {
                const response = await fetch('/api/notifications');
                if (!response.ok) throw new Error('Failed to fetch notifications');
                
                const data = await response.json();
                displayNotifications(data.notifications);
                window.allNotifications = data.notifications;
                document.getElementById('notificationCount').textContent = data.unreadCount;
            } catch (error) {
                console.error('Error loading notifications:', error);
                if (window.allNotifications) {
                    displayNotifications(window.allNotifications);
                }
            }
        }
        
        function displayNotifications(notifications) {
            const container = document.querySelector('#notifications .case-list');
            if (!container) return;
            
            const colorMap = {
                'urgent': 'var(--red)',
                'warning': 'var(--yellow)',
                'success': 'var(--green)',
                'info': 'var(--secondary-blue)'
            };
            
            if (!notifications.length) {
                container.innerHTML = '<p>No notifications are available.</p>';
                return;
            }
            container.innerHTML = notifications.map(notif => `
                <div class="case-card" style="border-left: 4px solid ${colorMap[notif.type] || 'var(--secondary-blue)'};">
                    <div class="case-header">
                        <div>
                            <div class="case-number">${escapeHtml(notif.icon)} ${escapeHtml(notif.title)}</div>
                            <div class="case-court">Case ${escapeHtml(notif.caseNumber)}</div>
                        </div>
                        <small style="color: var(--steel-grey);">${notif.timestamp}</small>
                    </div>
                    <p style="color: var(--steel-grey); margin-top: 0.5rem;">${escapeHtml(notif.message)}</p>
                </div>
            `).join('');
        }
        
        // Defects
        async function loadDefects() {
            try {
                const response = await fetch('/api/defects');
                if (!response.ok) throw new Error('Failed to fetch defects');
                
                const data = await response.json();
                displayDefects(data.defects);
                window.allDefects = data.defects;
            } catch (error) {
                console.error('Error loading defects:', error);
                if (window.allDefects) {
                    displayDefects(window.allDefects);
                }
            }
        }
        
        function displayDefects(defects) {
            const container = document.querySelector('#defects .section');
            if (!container) return;
            
            if (defects.length === 0) {
                container.innerHTML = '<p style="color: var(--green); font-size: 1.1rem;">No defects are currently recorded.</p>';
                return;
            }
            
            container.innerHTML = defects.map(defect => `
                <div class="defect-item">
                    <div class="defect-header">
                        <div class="defect-case">${escapeHtml(defect.caseNumber)}</div>
                        <div class="defect-deadline">Deadline: ${escapeHtml(defect.deadline)}</div>
                    </div>
                    <div class="defect-reason">
                        <strong>Defect Reason:</strong> ${escapeHtml(defect.reason)}
                    </div>
                    <div class="case-actions">
                        <button class="btn btn-primary" onclick="uploadCorrectedDocument('${defect.caseNumber}')">Upload Corrected Document</button>
                        <button class="btn btn-outline" onclick="viewOriginalFiling('${defect.caseNumber}')">View Original Filing</button>
                    </div>
                </div>
            `).join('');
        }
        
        function uploadCorrectedDocument(caseNumber) {
            alert(`📄 Upload corrected document for case ${caseNumber}.`);
        }
        
        function viewOriginalFiling(caseNumber) {
            alert(`📋 View original filing details for case ${caseNumber}.`);
        }

        // Calendar Functions
        async function initializeCalendar() {
            if (!window.allCases) {
                try {
                    const response = await fetch('/api/cases');
                    if (!response.ok) throw new Error('Failed to load cases');
                    window.allCases = (await response.json()).cases || [];
                } catch (error) {
                    console.error('Error loading calendar cases:', error);
                    return;
                }
            }
            renderCalendar();
        }

        function renderCalendar() {
            const grid = document.getElementById('calendarGrid');
            const monthLabel = document.getElementById('calendarMonth');
            if (!grid || !monthLabel) return;

            const year = calendarMonth.getFullYear();
            const month = calendarMonth.getMonth();
            const firstWeekday = new Date(year, month, 1).getDay();
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const hearingDates = new Set((window.allCases || [])
                .filter(item => item.nextHearingDate)
                .map(item => String(item.nextHearingDate).slice(0, 10)));
            const today = new Date();
            const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

            monthLabel.textContent = calendarMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
            const weekdayHeaders = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                .map(day => `<div class="calendar-day-header">${day}</div>`)
                .join('');
            grid.innerHTML = weekdayHeaders + Array.from({ length: daysInMonth }, (_, index) => {
                const day = index + 1;
                const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const classes = ['calendar-day'];
                if (hearingDates.has(dateKey)) classes.push('has-hearing');
                if (dateKey === todayKey) classes.push('today');
                return `<div class="${classes.join(' ')}" style="grid-column:${(firstWeekday + day - 1) % 7 + 1}; grid-row:${Math.floor((firstWeekday + day - 1) / 7) + 2};" data-day="${day}"><div class="day-number">${day}</div>${hearingDates.has(dateKey) ? '<span class="day-indicator"></span>' : ''}</div>`;
            }).join('');
            grid.querySelectorAll('.calendar-day').forEach(day => {
                day.addEventListener('click', () => showDayHearings(day.dataset.day));
            });
        }

        async function loadTodayMatters() {
            if (!window.allCases) {
                try {
                    const response = await fetch('/api/cases');
                    if (!response.ok) throw new Error('Failed to load cases');
                    window.allCases = (await response.json()).cases || [];
                } catch (error) {
                    console.error('Error loading today\'s matters:', error);
                    return;
                }
            }

            const today = new Date();
            const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
            const matters = window.allCases.filter(item =>
                item.nextHearingDate && String(item.nextHearingDate).slice(0, 10) === todayKey
            );
            const container = document.querySelector('.todays-matters');
            const heading = document.querySelector('#today-matters .section-title');
            if (heading) heading.textContent = `Today's Matters - ${today.toLocaleDateString()}`;
            if (!container) return;
            container.innerHTML = matters.length ? matters.map(item => `
                <div class="matter-item">
                    <div class="time-slot">
                        <div class="time-display">${escapeHtml(item.timeSlot || 'Time not set')}</div>
                        <div class="time-buffer">${escapeHtml(item.stage || '')}</div>
                    </div>
                    <div class="matter-details">
                        <div class="case-number">${escapeHtml(item.caseNumber)}</div>
                        <div class="case-court">${escapeHtml(item.court || item.courtType || '')}</div>
                    </div>
                    <div class="live-status">${escapeHtml(item.status)}</div>
                </div>
            `).join('') : '<p>No hearings are scheduled for today.</p>';
        }
        
        function showDayHearings(day) {
            const selectedDate = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), Number(day));
            const selectedKey = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
            const hearings = (window.allCases || []).filter(c =>
                c.nextHearingDate && String(c.nextHearingDate).slice(0, 10) === selectedKey
            );
            alert(hearings.length
                ? `Hearings on ${selectedDate.toLocaleDateString()}:\n${hearings.map(c => `${c.caseNumber} - ${c.timeSlot}`).join('\n')}`
                : `No hearings are listed for ${selectedDate.toLocaleDateString()}.`);
        }

        function previousMonth() {
            calendarMonth.setDate(1);
            calendarMonth.setMonth(calendarMonth.getMonth() - 1);
            renderCalendar();
        }

        function nextMonth() {
            calendarMonth.setDate(1);
            calendarMonth.setMonth(calendarMonth.getMonth() + 1);
            renderCalendar();
        }
        
        // Analytics
        function updateAnalytics() {
            const cases = window.allCases || [];
            const disposed = cases.filter(item =>
                ['judgment', 'judgement', 'disposed', 'withdrawn'].includes(String(item.status || '').toLowerCase())
            ).length;
            const adjourned = cases.filter(item =>
                String(item.status || '').toLowerCase() === 'adjourned'
            ).length;
            const averageMinutes = cases.length
                ? Math.round(cases.reduce((total, item) => total + (Number(item.estimatedTime) || 0), 0) / cases.length)
                : 0;
            const values = document.querySelectorAll('#analytics .analytics-value');
            if (values[0]) values[0].textContent = `${cases.length ? Math.round(adjourned / cases.length * 100) : 0}%`;
            if (values[1]) values[1].textContent = `${cases.length ? Math.round(disposed / cases.length * 100) : 0}%`;
            if (values[2]) values[2].textContent = `${averageMinutes} min`;
            if (values[3]) values[3].textContent = String(cases.length);

            const courtList = document.getElementById('courtPerformance');
            if (courtList) {
                const byCourt = new Map();
                cases.forEach(item => {
                    const court = item.court || item.courtType || 'Unspecified court';
                    const summary = byCourt.get(court) || { total: 0, disposed: 0 };
                    summary.total++;
                    if (['judgment', 'judgement', 'disposed', 'withdrawn'].includes(String(item.status || '').toLowerCase())) {
                        summary.disposed++;
                    }
                    byCourt.set(court, summary);
                });
                courtList.innerHTML = byCourt.size ? Array.from(byCourt, ([court, summary]) => `
                    <div class="case-card">
                        <div class="case-header"><div class="case-number">${escapeHtml(court)}</div></div>
                        <div class="case-details">
                            <div class="case-detail-item"><div class="detail-label">Total Cases</div><div class="detail-value">${summary.total}</div></div>
                            <div class="case-detail-item"><div class="detail-label">Disposed</div><div class="detail-value">${summary.disposed}</div></div>
                            <div class="case-detail-item"><div class="detail-label">Disposal Rate</div><div class="detail-value">${Math.round(summary.disposed / summary.total * 100)}%</div></div>
                        </div>
                    </div>
                `).join('') : '<p>No case analytics are available.</p>';
            }
        }
        
        // Update current date
        function updateCurrentDate() {
            const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
            const today = new Date().toLocaleDateString('en-US', options);
            const dateElement = document.getElementById('currentDate');
            if (dateElement) {
                dateElement.textContent = today;
            }
        }
        
        // File new case
        async function submitCaseFiling(event) {
            event.preventDefault();
            
            const formData = {
                ...Object.fromEntries(new FormData(event.target).entries())
            };
            
            try {
                const response = await fetch('/api/file-case', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });
                
                const result = await response.json();
                if (!response.ok) throw new Error(result.error || 'Failed to file case');
                
                alert(`Case filed successfully.\nCase Number: ${result.caseNumber}\nDiary Number: ${result.diaryNumber}\nStatus: ${result.status}`);
                event.target.reset();
                await loadAllCases();
            } catch (error) {
                console.error('Error filing case:', error);
                alert(`Unable to file case: ${error.message}`);
            }
        }
        
        // Profile management
        function updateProfile() {
            const lawyerData = { mobile: document.getElementById('advocateMobile')?.value };
            
            fetch('/api/update-profile', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(lawyerData)
            })
            .then(async res => {
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Profile update failed');
                alert('Profile updated successfully.');
                loadLawyerProfile();
            })
            .catch(err => alert(`Error updating profile: ${err.message}`));
        }
        
        function changePassword() {
            const newPassword = prompt('Enter new password:');
            if (newPassword && newPassword.length >= 4) {
                alert('✅ Password change initiated. Verification email sent.');
            } else if (newPassword) {
                alert('❌ Password must be at least 4 characters long.');
            }
        }
        
        function logout() {
            if (confirm('Are you sure you want to logout?')) {
                window.location.href = '/logout';
            }
        }

        // Search and Filter
        document.addEventListener('DOMContentLoaded', function() {
            const searchInput = document.getElementById('caseSearch');
            if (searchInput) {
                searchInput.addEventListener('input', filterCases);
            }

            const filters = ['courtFilter', 'stageFilter', 'priorityFilter'];
            filters.forEach(filterId => {
                const filter = document.getElementById(filterId);
                if (filter) {
                    filter.addEventListener('change', filterCases);
                }
            });

            // Form submission
            const filingForm = document.querySelector('.filing-form');
            if (filingForm) {
                filingForm.addEventListener('submit', submitCaseFiling);
            }

            // Close modal on outside click
            window.addEventListener('click', function(e) {
                if (e.target.classList.contains('modal')) {
                    e.target.style.display = 'none';
                }
            });
            
            // Keyboard shortcuts
            document.addEventListener('keydown', function(e) {
                // Alt + D for Dashboard
                if (e.altKey && e.key === 'd') {
                    showSection('dashboard');
                }
                // Alt + C for My Cases
                if (e.altKey && e.key === 'c') {
                    showSection('my-cases');
                }
                // Alt + T for Today's Matters
                if (e.altKey && e.key === 't') {
                    showSection('today-matters');
                }
                // Alt + N for Notifications
                if (e.altKey && e.key === 'n') {
                    showSection('notifications');
                }
            });
        });

        // Readiness Management Section
        function showReadinessForm(caseNumber) {
            const form = `
                <div class="section">
                    <h3>Case Readiness - ${caseNumber}</h3>
                    <div class="form-group">
                        <label>Mark case as:</label>
                        <select id="readinessStatus" onchange="toggleReasonField()">
                            <option value="ready">Ready for Hearing</option>
                            <option value="not-ready">Not Ready</option>
                        </select>
                    </div>
                    <div class="form-group hidden" id="reasonField">
                        <label>Reason (Mandatory):</label>
                        <textarea placeholder="Please specify the reason for not being ready"></textarea>
                    </div>
                    <div class="form-group">
                        <label>Availability Window:</label>
                        <input type="datetime-local">
                    </div>
                    <button class="btn btn-primary">Submit Readiness Status</button>
                </div>
            `;
            console.log('Readiness form for:', caseNumber);
        }

        function toggleReasonField() {
            const status = document.getElementById('readinessStatus').value;
            const reasonField = document.getElementById('reasonField');
            if (status === 'not-ready') {
                reasonField.classList.remove('hidden');
            } else {
                reasonField.classList.add('hidden');
            }
        }

        // Notification sound/visual indicator (simulated)
        function checkNewNotifications() {
            // This would normally check for new notifications from server
            console.log('Checking for new notifications...');
        }

        // Set interval to check notifications every 30 seconds
        setInterval(checkNewNotifications, 30000);

        // Export case summary
        function exportCaseSummary(caseNumber) {
            alert(`Exporting case summary for ${caseNumber}\n\nFormats available:\n- PDF\n- Word Document\n- Excel Spreadsheet`);
        }

        // Print functionality
        function printCaseDetails() {
            window.print();
        }

        // Mobile menu toggle
        function toggleSidebar() {
            document.getElementById('sidebar').classList.toggle('active');
        }

        // Add mobile menu button for small screens
        if (window.innerWidth <= 768) {
            const menuBtn = document.createElement('button');
            menuBtn.innerHTML = '☰';
            menuBtn.style.cssText = 'position: fixed; top: 1rem; left: 1rem; z-index: 1001; padding: 0.5rem 1rem; background: var(--primary-navy); color: white; border: none; border-radius: 5px; font-size: 1.5rem; cursor: pointer;';
            menuBtn.onclick = toggleSidebar;
            document.body.appendChild(menuBtn);
        }

        // Simulate real-time updates for Today's Matters
        function updateLiveStatus() {
            const statusElements = document.querySelectorAll('.live-status');
            // This would normally fetch real-time data from server
            console.log('Updating live status for today\'s matters...');
        }

        // Update every 60 seconds
        setInterval(updateLiveStatus, 60000);

        // Auto-save notes functionality
        let notesSaveTimeout;
        function autoSaveNotes() {
            clearTimeout(notesSaveTimeout);
            notesSaveTimeout = setTimeout(() => {
                console.log('Auto-saving notes...');
                // Save to backend here
            }, 2000); // Save 2 seconds after user stops typing
        }

        // Add event listener to notes textarea when modal opens
        document.addEventListener('DOMContentLoaded', function() {
            const notesArea = document.querySelector('#caseDetailModal textarea');
            if (notesArea) {
                notesArea.addEventListener('input', autoSaveNotes);
            }
        });

        // Initialize dashboard
        console.log('NyaayDrishti Advocate Dashboard Loaded Successfully');
        console.log('Keyboard Shortcuts:');
        console.log('Alt + D: Dashboard');
        console.log('Alt + C: My Cases');
        console.log('Alt + T: Today\'s Matters');
        console.log('Alt + N: Notifications');