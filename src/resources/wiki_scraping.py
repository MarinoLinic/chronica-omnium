import requests
from bs4 import BeautifulSoup
import re

def wiki(url):
  if not url.startswith("https://en.wikipedia.org"):
        return ""
  
  response = requests.get(url)
  soup = BeautifulSoup(response.content, "html.parser")

  second_h2 = soup.find_all("h2")[1]

  paragraphs = [] 

  for element in second_h2.find_all_previous():
      if element.name == "p":
          paragraphs.append(element) 
      elif element.name == "h2":
          break

  concatenated_text = ""

  for paragraph in reversed(paragraphs):
      cleaned_text = re.sub(r"\[.*?\]", "", paragraph.text)
      if cleaned_text.strip():
          concatenated_text += cleaned_text + "\n"

  return concatenated_text

