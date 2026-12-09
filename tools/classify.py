"""Study tags layered on top of the answer keys' official indicators."""

import hashlib
import re


STAFFING = 'Staffing & onboarding'
LEADERSHIP = 'Leadership & coaching'
RELATIONS = 'Employee relations'
ETHICS = 'Workplace ethics & disputes'

FOCUS_BY_INDICATOR = {
    'SM:065': STAFFING, 'HR:360': STAFFING,
    'EI:009': LEADERSHIP, 'EI:041': LEADERSHIP, 'EI:059': LEADERSHIP,
    'EI:133': LEADERSHIP, 'SM:066': LEADERSHIP, 'EI:005': LEADERSHIP,
    'EC:015': RELATIONS, 'EI:015': RELATIONS, 'EI:037': RELATIONS,
    'EI:061': RELATIONS, 'EI:129': RELATIONS, 'EI:130': RELATIONS,
    'HR:411': ETHICS, 'BL:161': ETHICS,
}

# Labels here name the distinction being tested, including when the answer itself is a sentence.
ITEM_TAGS = {
    'sample22-3': (ETHICS, 'Settlement'),
    'sample22-17': (LEADERSHIP, 'Span of control'),
    'sample22-22': (RELATIONS, 'Employee involvement in change'),
    'sample22-24': (RELATIONS, 'Workplace trust'),
    'sample22-25': (RELATIONS, 'I-statements in conflict'),
    'sample22-26': (LEADERSHIP, 'Leadership creativity'),
    'sample22-29': (LEADERSHIP, 'Democratic management'),
    'sample22-38': (STAFFING, 'Applicant screening'),
    'sample22-69': (ETHICS, 'Arbitration vs. mediation'),
    'sample22-83': (LEADERSHIP, 'Delegation'),
    'sample22-96': (LEADERSHIP, 'Employee motivation'),
    'sample22-97': (LEADERSHIP, 'Managerial control'),
    'sample23-5': (ETHICS, 'Mediation'),
    'sample23-23': (LEADERSHIP, 'Humility in coaching'),
    'sample23-24': (LEADERSHIP, 'Employee motivation'),
    'sample23-29': (RELATIONS, 'Team collaboration'),
    'sample23-38': (ETHICS, 'Globalization and HR policy'),
    'sample23-95': (LEADERSHIP, 'Span of control'),
    'sample23-98': (STAFFING, 'Training and knowledge transfer'),
    'sample23-99': (RELATIONS, 'Employee involvement in change'),
    'sample23-100': (RELATIONS, 'Employee involvement in change'),
    'district25-2': (STAFFING, 'Workload vs. workforce analysis'),
    'district25-7': (LEADERSHIP, 'Monitoring team performance'),
    'district25-10': (LEADERSHIP, 'Constructive feedback'),
    'district25-18': (RELATIONS, 'Working relationships'),
    'district25-29': (RELATIONS, 'Employee involvement in change'),
    'district25-41': (ETHICS, 'Arbitration vs. mediation'),
    'district25-44': (LEADERSHIP, 'Directing employees'),
    'district25-94': (ETHICS, 'Conflicting obligations in HR'),
    'district26-11': (STAFFING, 'New employee orientation'),
    'district26-18': (RELATIONS, 'Union federations'),
    'district26-20': (RELATIONS, 'Team collaboration'),
    'district26-23': (LEADERSHIP, 'Constructive feedback'),
    'district26-39': (LEADERSHIP, 'Change leadership'),
    'district26-58': (RELATIONS, 'Employee morale during change'),
    'district26-72': (LEADERSHIP, 'Managerial control'),
    'district26-82': (ETHICS, 'Mediation'),
    'district26-88': (STAFFING, 'HR management responsibilities'),
    'district26-100': (LEADERSHIP, 'Directing employees'),
    'icdc26-1': (LEADERSHIP, 'Directing employees'),
    'icdc26-2': (RELATIONS, 'Knowledge hoarding'),
    'icdc26-5': (LEADERSHIP, 'Authoritarian management'),
    'icdc26-6': (STAFFING, 'Job description vs. job specification'),
    'icdc26-11': (ETHICS, 'Arbitration vs. mediation'),
    'icdc26-24': (ETHICS, 'Mediation'),
    'icdc26-33': (RELATIONS, 'Team development: norming'),
    'icdc26-43': (STAFFING, 'New hire paperwork'),
    'icdc26-67': (LEADERSHIP, 'Extrinsic motivation'),
    'icdc26-79': (RELATIONS, 'Employee stress during change'),
    'icdc26-88': (RELATIONS, 'ADKAR change management'),
}

FORMAT_OVERRIDES = {
    'sample22-25': 'Best action', 'sample22-69': 'Compare', 'district25-2': 'Compare',
    'district25-41': 'Compare', 'icdc26-6': 'Compare', 'icdc26-11': 'Compare',
    'sample22-17': 'Scenario', 'sample22-38': 'Scenario', 'icdc26-43': 'Term recall',
    'sample22-37': 'Calculation', 'district25-16': 'Calculation', 'icdc26-27': 'Calculation',
}
TERM_OVERRIDES = {
    'sample22-37': 'Free cash flow', 'district25-16': 'Free cash flow',
    'district26-56': 'Price-to-cash-flow ratio', 'icdc26-27': 'Operating cost per unit',
}

def normalize(text):
    return re.sub(r'[^\w]+', ' ', text.casefold().replace('’', '').replace("'", '')).strip()


def short_id(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()[:14]


def format_of(row):
    stem = row['stem']
    if row['id'] in FORMAT_OVERRIDES:
        return FORMAT_OVERRIDES[row['id']]
    if re.search(r'\bcalculate\b|\bhow much\b.{0,75}\b(cost|profit|interest|tax|earn|pay|deprecia)|\bwhat is (?:the|its|his|her)\b.{0,45}\b(rate of return|net income|gross profit|markup)', stem, re.I) and re.search(r'\d', stem):
        return 'Calculation'
    if re.search(r'\b(difference between|differ from|distinguish|compared (?:with|to)|in contrast to)\b', stem, re.I):
        return 'Compare'
    if re.search(r'\b(first|next|final|last) (?:step|phase|stage|component|action|thing)\b|\bstep should\b|\bwhat should .{0,30} do first\b', stem, re.I):
        return 'Sequence'
    if re.search(r'\b(best way|best course|best response|should|most effective way|most appropriate action)\b', stem, re.I):
        return 'Best action'
    if re.search(r'[.!?] [A-Z][a-z]+ |\b(?:her|his|your|their) (?:company|work|business|colleague|team|boss)\b|\bexample of\b', stem) or len(stem) > 150:
        return 'Scenario'
    return 'Term recall'


def term_of(row):
    answer = row['options'][row['answer']].strip(' .:;?!"“”')
    if (1 <= len(answer.split()) <= 5 and len(answer) <= 48 and not re.search(r'[;$%\d]', answer)
            and not re.match(r'(the|a|an|it|they|its|are|to|use|using|make|making|having|by|more|less|doing|determine|help|avoid|offer|will|often|increase|decrease|being|is|when|during)\b', answer, re.I)):
        return answer[0].upper() + answer[1:]
    skill = re.sub(r'^(explain|describe|discuss|identify|demonstrate|use|analyze) (the )?(nature of |concept of )?', '', row['skill'], flags=re.I)
    return skill[0].upper() + skill[1:]


def classify(rows):
    joint_labels = {}
    for row in rows:
        signature = normalize(row['stem'])
        row['stemKey'] = short_id(signature)
        row['group'] = short_id('|'.join([signature, *sorted(map(normalize, row['options'])), normalize(row['options'][row['answer']])]))
        row['format'] = format_of(row)
        focus, term = ITEM_TAGS.get(row['id'], (FOCUS_BY_INDICATOR.get(row['indicator']), term_of(row)))
        term = TERM_OVERRIDES.get(row['id'], term)
        if row['indicator'] == 'SM:065' and term.casefold() == 'staffing':
            term = 'Staffing'
        row['focus'] = focus
        row['term'] = term
        if row['id'] in ITEM_TAGS or row['group'] not in joint_labels:
            joint_labels[row['group']] = (focus, term)
    for row in rows:
        row['focus'], row['term'] = joint_labels[row['group']]
