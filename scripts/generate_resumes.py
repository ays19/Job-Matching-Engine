import os
import json
from fpdf import FPDF

# Create output directory for resumes
OUTPUT_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "resumes")
os.makedirs(OUTPUT_DIR, exist_ok=True)

CANDIDATES = [
    {
        "name": "Alice Johnson",
        "email": "alice.j@example.com",
        "title": "Senior Frontend Developer",
        "summary": "Experienced frontend engineer specialized in React and Next.js.",
        "skills": ["React.js", "Next.js", "TypeScript", "Tailwind CSS", "Redux", "GraphQL"],
        "experience": [
            "Senior Frontend Engineer at TechCorp (2019-Present): Led the migration of legacy apps to Next.js, improving SEO and performance.",
            "Web Developer at WebSolutions (2015-2019): Built responsive web apps using React and Redux."
        ],
        "education": "B.S. in Computer Science, University of Technology",
        "fit": "Perfect match for Role A"
    },
    {
        "name": "Bob Smith",
        "email": "bob.smith@example.com",
        "title": "Backend Systems Engineer",
        "summary": "Python backend developer with a passion for building fast, scalable APIs.",
        "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Redis", "AWS"],
        "experience": [
            "Backend Engineer at DataStream (2020-Present): Designed and implemented high-throughput microservices using FastAPI.",
            "Software Engineer at DevWorks (2017-2020): Maintained Django monolith and eventually split it into microservices."
        ],
        "education": "M.S. in Software Engineering, State University",
        "fit": "Perfect match for Role B"
    },
    {
        "name": "Charlie Davis",
        "email": "cdavis@example.com",
        "title": "Machine Learning Engineer",
        "summary": "Data scientist turned ML engineer, focusing on NLP and LLMs.",
        "skills": ["Python", "PyTorch", "TensorFlow", "SQL", "HuggingFace", "AWS SageMaker"],
        "experience": [
            "ML Engineer at AI Innovate (2021-Present): Deployed transformer models for sentiment analysis, reducing latency by 40%.",
            "Data Scientist at AnalyticsPro (2018-2021): Developed predictive churn models using Scikit-Learn."
        ],
        "education": "Ph.D. in Computer Science (Machine Learning), Tech Institute",
        "fit": "Perfect match for Role C"
    },
    {
        "name": "Diana Evans",
        "email": "d.evans@example.com",
        "title": "DevOps Engineer",
        "summary": "Infrastructure automation expert with a strong background in Kubernetes.",
        "skills": ["Kubernetes", "Docker", "Terraform", "AWS", "GCP", "Bash", "Python", "GitHub Actions"],
        "experience": [
            "Senior DevOps Engineer at CloudScale (2019-Present): Managed EKS clusters and automated infrastructure provisioning with Terraform.",
            "SysAdmin at OldTech (2014-2019): Maintained Linux servers and wrote bash scripts for automation."
        ],
        "education": "B.S. in Information Technology, City College",
        "fit": "Perfect match for Role D"
    },
    {
        "name": "Evan Wright",
        "email": "evan.w@example.com",
        "title": "Technical Product Manager",
        "summary": "Product leader with 5 years of experience in B2B SaaS and API products.",
        "skills": ["Agile", "Scrum", "Jira", "API Design", "Data Analytics", "Product Strategy"],
        "experience": [
            "TPM at SaaSPlatform (2020-Present): Led a cross-functional team to launch a new developer API, resulting in a 20% increase in enterprise adoption.",
            "Software Engineer at StartUp Inc (2016-2020): Developed backend features before transitioning to product management."
        ],
        "education": "B.S. in Computer Science, MBA from Business School",
        "fit": "Perfect match for Role E"
    },
    {
        "name": "Fiona Green",
        "email": "fiona.g@example.com",
        "title": "Junior Web Developer",
        "summary": "Recent bootcamp grad looking for a frontend role.",
        "skills": ["HTML", "CSS", "JavaScript", "React.js"],
        "experience": [
            "Web Dev Intern at LocalAgency (2023): Assisted in building landing pages."
        ],
        "education": "Coding Bootcamp Certificate",
        "fit": "Under-qualified for Role A"
    },
    {
        "name": "George King",
        "email": "g.king@example.com",
        "title": "VP of Engineering",
        "summary": "Engineering leader with 15 years of experience managing large teams.",
        "skills": ["Leadership", "System Architecture", "Python", "Cloud Strategy", "Budgeting"],
        "experience": [
            "VP of Engineering at BigCorp (2015-Present): Managed a 100+ person engineering department.",
            "Director of Engineering at MidSize (2010-2015): Scaled the team from 10 to 50 engineers."
        ],
        "education": "M.S. in Computer Science",
        "fit": "Over-qualified for all roles"
    },
    {
        "name": "Hannah White",
        "email": "hannah.w@example.com",
        "title": "Full Stack Developer (Java/Angular)",
        "summary": "Enterprise developer with heavy Java background.",
        "skills": ["Java", "Spring Boot", "Angular", "Oracle SQL", "Jenkins"],
        "experience": [
            "Software Engineer at BankCorp (2017-Present): Maintained core banking applications using Java and Spring."
        ],
        "education": "B.S. in Computer Engineering",
        "fit": "Cross-domain / Wrong tech stack for Role B (Java instead of Python)"
    },
    {
        "name": "Ian Black",
        "email": "ian.b@example.com",
        "title": "Data Analyst",
        "summary": "Analyst skilled in dashboards and reporting.",
        "skills": ["SQL", "Tableau", "Excel", "Python (Pandas)"],
        "experience": [
            "Data Analyst at RetailCo (2020-Present): Created daily sales dashboards and ad-hoc SQL reports."
        ],
        "education": "B.A. in Economics",
        "fit": "Under-qualified for Role C (Missing ML/Deep Learning)"
    },
    {
        "name": "Julia Brown",
        "email": "julia.b@example.com",
        "title": "Scrum Master",
        "summary": "Certified Scrum Master facilitating Agile processes.",
        "skills": ["Scrum", "Agile", "Jira", "Kanban"],
        "experience": [
            "Scrum Master at DevTeam (2018-Present): Facilitated sprint planning, retrospectives, and removed blockers for a team of 8 engineers."
        ],
        "education": "B.A. in Communications, CSM Certification",
        "fit": "Cross-domain / Mismatch for Role E (Not technical enough)"
    }
]

class ResumePDF(FPDF):
    def header(self):
        self.set_font("Arial", "B", 16)

    def footer(self):
        self.set_y(-15)
        self.set_font("Arial", "I", 8)
        self.cell(0, 10, f"Page {self.page_no()}", 0, 0, "C")

def generate_pdf(candidate, filepath):
    pdf = ResumePDF()
    pdf.add_page()
    
    # Name & Title
    pdf.set_font("Arial", "B", 24)
    pdf.cell(0, 10, candidate["name"], 0, 1, "C")
    
    pdf.set_font("Arial", "I", 14)
    pdf.cell(0, 10, candidate["title"], 0, 1, "C")
    
    pdf.set_font("Arial", "", 12)
    pdf.cell(0, 10, candidate["email"], 0, 1, "C")
    pdf.ln(5)
    
    # Summary
    pdf.set_font("Arial", "B", 14)
    pdf.cell(0, 10, "Summary", 0, 1)
    pdf.set_font("Arial", "", 12)
    pdf.multi_cell(0, 10, candidate["summary"])
    pdf.ln(5)
    
    # Skills
    pdf.set_font("Arial", "B", 14)
    pdf.cell(0, 10, "Skills", 0, 1)
    pdf.set_font("Arial", "", 12)
    pdf.multi_cell(0, 10, ", ".join(candidate["skills"]))
    pdf.ln(5)
    
    # Experience
    pdf.set_font("Arial", "B", 14)
    pdf.cell(0, 10, "Experience", 0, 1)
    pdf.set_font("Arial", "", 12)
    for exp in candidate["experience"]:
        pdf.multi_cell(0, 10, f"- {exp}")
    pdf.ln(5)
    
    # Education
    pdf.set_font("Arial", "B", 14)
    pdf.cell(0, 10, "Education", 0, 1)
    pdf.set_font("Arial", "", 12)
    pdf.cell(0, 10, candidate["education"], 0, 1)
    
    pdf.output(filepath)
    print(f"Generated {filepath}")

def main():
    print(f"Generating 10 resumes in {OUTPUT_DIR}...")
    for candidate in CANDIDATES:
        filename = candidate["name"].replace(" ", "_").lower() + ".pdf"
        filepath = os.path.join(OUTPUT_DIR, filename)
        generate_pdf(candidate, filepath)
    print("Done!")

if __name__ == "__main__":
    main()
