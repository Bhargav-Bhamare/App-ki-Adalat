import '/JS/cMaster.js';

const scrutinyBody = document.getElementById('scrutinyQueueBody');

function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

async function loadScrutinyQueue() {
    if (!scrutinyBody) return;
    try {
        const response = await fetch('/api/scrutiny-queue');
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to load scrutiny queue');

        document.getElementById('scrutinyQueueCount').textContent = result.totalCount;
        if (!result.cases.length) {
            scrutinyBody.innerHTML = '<tr><td colspan="7">No filings are awaiting scrutiny.</td></tr>';
            return;
        }

        scrutinyBody.innerHTML = result.cases.map((item) => `
            <tr data-case-id="${escapeHtml(item._id)}">
                <td><strong>${escapeHtml(item.diaryNumber)}</strong></td>
                <td>${item.filedAt ? new Date(item.filedAt).toLocaleDateString() : '—'}</td>
                <td>${escapeHtml(item.caseType)}</td>
                <td>${escapeHtml(item.lawyerName)}</td>
                <td>${item.daysPending} day${item.daysPending === 1 ? '' : 's'}</td>
                <td>
                    <span class="status-badge status-pending">${escapeHtml(item.status)}</span>
                    ${item.scrutinyReason ? `<br><small>${escapeHtml(item.scrutinyReason)}</small>` : ''}
                </td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-approve btn-sm" data-review="approve">Approve</button>
                        <button class="btn btn-object btn-sm" data-review="object">Object</button>
                    </div>
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Unable to load scrutiny queue:', error);
        scrutinyBody.innerHTML = '<tr><td colspan="7">Unable to load scrutiny queue. Refresh to try again.</td></tr>';
    }
}

scrutinyBody?.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-review]');
    if (!button) return;

    const row = button.closest('[data-case-id]');
    const action = button.dataset.review;
    const reason = action === 'object'
        ? window.prompt('Enter the filing objection and required correction:')
        : undefined;
    if (action === 'object' && (!reason || !reason.trim())) return;

    button.disabled = true;
    try {
        const response = await fetch(`/api/cases/${encodeURIComponent(row.dataset.caseId)}/review`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, reason })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Unable to review filing');
        await loadScrutinyQueue();
    } catch (error) {
        console.error('Unable to review filing:', error);
        window.alert(`Unable to review filing: ${error.message}`);
        button.disabled = false;
    }
});

function scrollToSection(sectionId) {
    document.getElementById(sectionId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
}

window.scrollToSection = scrollToSection;

function filterCases() {
    const priorityFilter = document.getElementById('priority-filter').value;
    const stageFilter = document.getElementById('stage-filter').value;
    const advocateSearch = document.getElementById('advocate-search').value.toLowerCase();
    const pendingOnly = document.getElementById('pending-toggle').checked;

    document.querySelectorAll('.case-row').forEach((row) => {
        const priorityBadge = row.querySelector('.priority-badge');
        const priority = priorityBadge?.classList.contains('priority-high') ? 'high'
            : priorityBadge?.classList.contains('priority-medium') ? 'medium' : 'low';
        const stage = row.cells[3].textContent.toLowerCase();
        const status = row.querySelector('.status-badge').textContent.toLowerCase();
        const caseTitle = row.cells[2].textContent.toLowerCase();
        const visible = (!priorityFilter || priority === priorityFilter)
            && (!stageFilter || stage.includes(stageFilter.toLowerCase()))
            && (!advocateSearch || caseTitle.includes(advocateSearch))
            && (!pendingOnly || status === 'pending');
        row.style.display = visible ? '' : 'none';
    });
}

document.addEventListener('DOMContentLoaded', () => {
    ['priority-filter', 'stage-filter', 'advocate-search', 'pending-toggle'].forEach((id) => {
        const element = document.getElementById(id);
        element?.addEventListener(id === 'advocate-search' ? 'input' : 'change', filterCases);
    });
    loadScrutinyQueue();
    setInterval(loadScrutinyQueue, 30000);
});
