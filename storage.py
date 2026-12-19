import os
from sqlalchemy import create_engine,Column,String,Integer,JSON,ForeignKey
from sqlalchemy.orm import declarative_base,sessionmaker
Base=declarative_base()
engine=create_engine(os.getenv('DATABASE_URL','sqlite:///local.db'),pool_pre_ping=True)
Session=sessionmaker(engine,expire_on_commit=False)
class User(Base):
    __tablename__='accounts'
    id=Column(Integer,primary_key=True)
    email=Column(String(240),unique=True)
    password=Column(String)
    nonce=Column(String)
    state=Column(JSON)
class Version(Base):
    __tablename__='versions'
    id=Column(Integer,primary_key=True)
    config=Column(JSON)
class Event(Base):
    __tablename__='events'
    id=Column(Integer,primary_key=True)
    owner=Column(ForeignKey('accounts.id'),index=True)
    version=Column(ForeignKey('versions.id'))
    kind=Column(String)
    payload=Column(JSON)
def setup():
    from catalog import seed
    Base.metadata.create_all(engine)
    with Session.begin() as s:
        if not s.get(Version,1):s.add(Version(id=1,config=seed()))

