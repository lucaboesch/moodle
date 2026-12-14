// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Controls the fragment overview loadings.
 *
 * @module     core_course/local/overview/overviewpage
 * @copyright  2025 Ferran Recio <ferran@moodle.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

import CourseContent from 'core_courseformat/local/content';
import CollapsableSection from 'core/local/collapsable_section/controls';
import {eventTypes as collapsableSectionEventTypes} from 'core/local/collapsable_section/events';
import Fragment from 'core/fragment';
import {getCurrentCourseEditor} from 'core_courseformat/courseeditor';
import Pending from 'core/pending';
import Templates from 'core/templates';

const selectors = {
    // The toggle-all (expand all/collapse all) control.
    TOGGLEALL: '[data-action="toggle-all"]',
    // Each activity type collapsable section content.
    SECTION: '[data-mdl-component="core/local/collapsable_section"]',
};

const classes = {
    // Applied to the toggle-all control when all sections are collapsed.
    COLLAPSED: 'collapsed',
    // Bootstrap marker present on an expanded collapsable section.
    SHOWN: 'show',
};

/**
 * Whether a collapsable section is currently expanded.
 *
 * This reads the DOM directly instead of instantiating a Bootstrap Collapse, which
 * would expand a collapsed section as a side effect (its constructor toggles when
 * created with the default config).
 *
 * @private
 * @param {HTMLElement} section The collapsable section content element.
 * @return {boolean} True if the section is expanded.
 */
const isExpanded = (section) => section.classList.contains(classes.SHOWN);

/**
 * Initialize the overview page.
 *
 * @param {String} selector The selector where the overview page is located.
 */
export const init = async(selector) => {
    const pageElement = document.querySelector(selector);
    if (!pageElement) {
        throw new Error('No elements found with the selector: ' + selector);
    }

    pageElement.addEventListener(
        collapsableSectionEventTypes.shown,
        event => {
            refreshToggleAll(pageElement);
            const fragmentElement = getFragmentContainer(event.target);
            if (!fragmentElement) {
                return;
            }
            loadFragmentContent(fragmentElement);
        }
    );

    pageElement.addEventListener(
        collapsableSectionEventTypes.hidden,
        () => refreshToggleAll(pageElement)
    );

    initToggleAll(pageElement);

    // The overview page is considered an alternative course view page so it must
    // include the course content component to capture any possible action. For example,
    // capturing manual completion toggles.
    return new CourseContent({
        element: pageElement,
        reactive: getCurrentCourseEditor(),
    });
};

/**
 * Initialize the expand all/collapse all toggler.
 *
 * @private
 * @param {HTMLElement} pageElement The overview page element.
 */
const initToggleAll = (pageElement) => {
    const toggler = pageElement.querySelector(selectors.TOGGLEALL);
    if (!toggler) {
        return;
    }

    const sections = getSections(pageElement);
    // Let the toggler control every collapsable section for assistive technologies.
    toggler.setAttribute(
        'aria-controls',
        sections.map(section => section.id).filter(Boolean).join(' ')
    );

    // The toggler is a real button, so Space and Enter already trigger the click event.
    toggler.addEventListener('click', event => {
        event.preventDefault();
        const sections = getSections(pageElement);
        // Decide the action from the real section state rather than the toggler label,
        // so a partially expanded list still does something sensible.
        const expand = sections.every(section => !isExpanded(section));
        sections.forEach(section => {
            // Only act on sections that actually need to change, so we never instantiate
            // a collapsed section just to hide it (which would briefly expand it).
            if (expand === isExpanded(section)) {
                return;
            }
            const control = new CollapsableSection(section);
            if (expand) {
                control.show();
            } else {
                control.hide();
            }
        });
    });

    refreshToggleAll(pageElement);
};

/**
 * Refresh the expand all/collapse all toggler state.
 *
 * The toggler reads "Expand all" only while every section is collapsed; as soon as any
 * section is expanded (including a single one expanded manually) it reads "Collapse all",
 * so its label always matches the action a click will perform.
 *
 * @private
 * @param {HTMLElement} pageElement The overview page element.
 */
const refreshToggleAll = (pageElement) => {
    const toggler = pageElement.querySelector(selectors.TOGGLEALL);
    if (!toggler) {
        return;
    }

    const sections = getSections(pageElement);
    if (sections.length === 0) {
        return;
    }

    const allCollapsed = sections.every(section => !isExpanded(section));
    toggler.classList.toggle(classes.COLLAPSED, allCollapsed);
    toggler.setAttribute('aria-expanded', String(!allCollapsed));
};

/**
 * Get all the collapsable sections of the overview page.
 *
 * @private
 * @param {HTMLElement} pageElement The overview page element.
 * @return {HTMLElement[]} The collapsable section content elements.
 */
const getSections = (pageElement) => [...pageElement.querySelectorAll(selectors.SECTION)];

/**
 * Load the fragment content.
 *
 * @private
 * @param {HTMLElement} element The element where the fragment content will be loaded.
 */
const loadFragmentContent = (element) => {
    if (element.dataset.loaded) {
        return;
    }

    const pendingReload = new Pending(`course_overviewtable_${element.dataset.modname}`);

    const promise = Fragment.loadFragment(
        'core_course',
        'course_overview',
        element.dataset.contextid,
        {
            courseid: element.dataset.courseid,
            modname: element.dataset.modname,
        }
    );

    promise.then(async(html, js) => {
        Templates.runTemplateJS(js);
        element.innerHTML = html;
        // Templates.replaceNode(element, html, js);
        element.dataset.loaded = true;
        pendingReload.resolve();
        return true;
    }).catch(() => {
        pendingReload.resolve();
    });
};

/**
 * Get the fragment container.
 *
 * @private
 * @param {HTMLElement} element The element where the fragment container is located.
 * @return {HTMLElement|null} The fragment container.
 */
const getFragmentContainer = (element) => {
    const result = element.querySelector('[data-region="loading-icon-container"]');
    if (!result) {
        return null;
    }
    if (!result.dataset.contextid || !result.dataset.courseid || !result.dataset.modname) {
        throw new Error('The element is missing required data attributes.');
    }
    return result;
};
